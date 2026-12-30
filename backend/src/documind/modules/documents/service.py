"""Document upload metadata and status business operations."""

from hashlib import sha256
from io import BytesIO
from pathlib import PurePath
from uuid import UUID, uuid4
from zipfile import BadZipFile, ZipFile

from documind.core.exceptions import (
    ForbiddenError,
    NotFoundError,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
)
from documind.domain.entities import Document
from documind.domain.repositories import DocumentRepository, WorkspaceRepository
from documind.infrastructure.storage import Storage
from documind.modules.documents.schemas import (
    DocumentPageResponse,
    DocumentResponse,
    DocumentStatusResponse,
)

ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
}


class DocumentService:
    def __init__(
        self,
        repository: DocumentRepository,
        workspace_repository: WorkspaceRepository,
        storage: Storage,
        *,
        max_upload_bytes: int,
    ) -> None:
        self._repository = repository
        self._workspaces = workspace_repository
        self._storage = storage
        self._max_upload_bytes = max_upload_bytes

    @staticmethod
    def _response(document: Document) -> DocumentResponse:
        return DocumentResponse(
            id=document.id,
            workspace_id=document.workspace_id,
            uploaded_by_id=document.uploaded_by_id,
            title=document.title,
            original_filename=document.original_filename,
            mime_type=document.mime_type,
            size_bytes=document.size_bytes,
            storage_provider=document.storage_provider,
            status=document.status,
            checksum_sha256=document.checksum_sha256,
            processing_metadata=document.processing_metadata or {},
            error_message=document.error_message,
            created_at=document.created_at,
            updated_at=document.updated_at,
        )

    async def upload(
        self,
        *,
        workspace_id: UUID,
        uploaded_by_id: UUID,
        filename: str,
        mime_type: str,
        content: bytes,
    ) -> DocumentResponse:
        if not await self._workspaces.is_member(workspace_id, uploaded_by_id):
            raise ForbiddenError("Workspace access denied")
        if len(content) > self._max_upload_bytes:
            raise PayloadTooLargeError()

        safe_name = self._validate_filename(filename)
        extension = PurePath(safe_name).suffix.lower()
        expected_mime = ALLOWED_TYPES.get(extension)
        if expected_mime is None or mime_type.lower() not in {
            expected_mime,
            "application/octet-stream",
        }:
            raise UnsupportedMediaTypeError(
                "Only PDF, DOCX and TXT files are supported"
            )
        self._validate_signature(extension, content)

        document_id = uuid4()
        checksum = sha256(content).hexdigest()
        storage_reference = await self._storage.save(
            workspace_id=workspace_id,
            document_id=document_id,
            extension=extension,
            content=content,
        )
        title = PurePath(safe_name).stem[:500]
        try:
            document = await self._repository.create(
                id=document_id,
                workspace_id=workspace_id,
                uploaded_by_id=uploaded_by_id,
                title=title,
                original_filename=safe_name,
                mime_type=expected_mime,
                size_bytes=len(content),
                storage_provider="local",
                storage_reference=storage_reference,
                checksum_sha256=checksum,
            )
        except Exception:
            await self._storage.delete(storage_reference)
            raise
        return self._response(document)

    async def list(
        self,
        *,
        workspace_id: UUID,
        actor_id: UUID,
        status: tuple[str, ...],
        search: str | None,
        offset: int,
        limit: int,
    ) -> DocumentPageResponse:
        await self._require_member(workspace_id, actor_id)
        page = await self._repository.list(
            workspace_id,
            status=status,
            search=search,
            offset=offset,
            limit=limit,
        )
        return DocumentPageResponse(
            items=[self._response(item) for item in page.items],
            total=page.total,
            offset=page.offset,
            limit=page.limit,
        )

    async def get(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
        actor_id: UUID,
    ) -> DocumentResponse:
        await self._require_member(workspace_id, actor_id)
        document = await self._repository.get(workspace_id, document_id)
        if document is None:
            raise NotFoundError("Document not found")
        return self._response(document)

    async def status(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
        actor_id: UUID,
    ) -> DocumentStatusResponse:
        document = await self.get(
            workspace_id=workspace_id,
            document_id=document_id,
            actor_id=actor_id,
        )
        return DocumentStatusResponse(
            id=document.id,
            status=document.status,
            processing_metadata=document.processing_metadata,
            error_message=document.error_message,
            updated_at=document.updated_at,
        )

    async def delete(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
        actor_id: UUID,
    ) -> None:
        await self._require_member(workspace_id, actor_id)
        document = await self._repository.get(workspace_id, document_id)
        if document is None:
            raise NotFoundError("Document not found")
        await self._repository.delete(workspace_id, document_id)
        storage_reference = getattr(document, "storage_reference", None)
        if storage_reference:
            await self._storage.delete(storage_reference)

    async def _require_member(self, workspace_id: UUID, actor_id: UUID) -> None:
        if not await self._workspaces.is_member(workspace_id, actor_id):
            raise ForbiddenError("Workspace access denied")

    @staticmethod
    def _validate_filename(filename: str) -> str:
        if not filename or "\x00" in filename:
            raise UnsupportedMediaTypeError("Invalid filename")
        if "/" in filename or "\\" in filename:
            raise UnsupportedMediaTypeError("Path separators are not allowed")
        safe_name = filename.strip()
        if safe_name in {"", ".", ".."}:
            raise UnsupportedMediaTypeError("Invalid filename")
        if len(safe_name) > 500:
            raise UnsupportedMediaTypeError("Filename is too long")
        return safe_name

    @staticmethod
    def _validate_signature(extension: str, content: bytes) -> None:
        if extension == ".pdf":
            if not content.startswith(b"%PDF-"):
                raise UnsupportedMediaTypeError("Invalid PDF file signature")
        elif extension == ".docx":
            try:
                with ZipFile(BytesIO(content)) as archive:
                    names = set(archive.namelist())
                    if "[Content_Types].xml" not in names or not any(
                        name.startswith("word/")
                        for name in names
                    ):
                        raise UnsupportedMediaTypeError("Invalid DOCX file")
            except BadZipFile as exc:
                raise UnsupportedMediaTypeError("Invalid DOCX file signature") from exc
        elif extension == ".txt":
            if b"\x00" in content:
                raise UnsupportedMediaTypeError("Invalid TXT file")
            try:
                content.decode("utf-8")
            except UnicodeDecodeError as exc:
                raise UnsupportedMediaTypeError("TXT files must use UTF-8") from exc
