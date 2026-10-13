import Link from "next/link";
import { getUser } from "@/lib/dal";
import { acceptInvite } from "@/lib/actions/org";

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const user = await getUser();

  if (!token) {
    return <p className="el-muted text-center">Missing invite token.</p>;
  }

  if (!user) {
    return (
      <div className="flex flex-col gap-4 text-center">
        <p className="el-muted">
          Log in or create an account with the email address this invite was
          sent to, then come back to this link.
        </p>
        <div className="flex justify-center gap-3">
          <Link href={`/login?next=/join?token=${token}`} className="el-btn">
            Log in
          </Link>
          <Link href={`/signup?next=/join?token=${token}`} className="el-btn-outline">
            Sign up
          </Link>
        </div>
      </div>
    );
  }

  const result = await acceptInvite(token);

  return <p className="el-muted text-center">{result.message}</p>;
}
