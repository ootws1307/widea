import { signIn } from "@/app/actions";

export function SignInButton({
  returnTo = "/",
  children = "Sign in with GitHub",
}: {
  returnTo?: string;
  children?: React.ReactNode;
}) {
  return (
    <form action={signIn.bind(null, returnTo)}>
      <button className="button button-primary">{children}</button>
    </form>
  );
}
