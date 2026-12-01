import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AuthErrorPage() {
  return (
    <Card className="border-red-200 shadow-2xl">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <CardTitle>Authentication Error</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-center text-sm text-gray-600">
        <p>We could not verify your credentials or session. Please sign in again.</p>
        <Link
          href="/auth/login"
          className="inline-flex w-full items-center justify-center rounded-md bg-orange-600 px-4 py-2 font-medium text-white hover:bg-orange-700"
        >
          Back to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
