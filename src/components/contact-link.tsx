import { connection } from "next/server";

/** How to reach whoever runs this site, when CONTACT_EMAIL is set. */
export async function ContactLink({ before }: { before: string }) {
  await connection();
  const email = process.env.CONTACT_EMAIL;
  if (!email) return null;
  return (
    <p>
      {before}{" "}
      <a href={`mailto:${email}`} className="underline">
        {email}
      </a>
      .
    </p>
  );
}
