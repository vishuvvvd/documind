"""Authentication and security helpers."""

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error

password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    if len(password) < 12:
        raise ValueError("Password must contain at least 12 characters")
    return password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        password_hasher.verify(password_hash, password)
        return True
    except Argon2Error:
        return False
