import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterForm } from "@/features/auth/components/register-form";

export default function RegisterPage() {
  return (
    <Card className="w-full border-0 shadow-none">
      <CardHeader className="px-0 pt-0">
        <CardTitle className="text-2xl">Create an account</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <RegisterForm />
      </CardContent>
    </Card>
  );
}
