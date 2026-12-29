import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactLink } from "@/components/contact-link";

export const metadata: Metadata = { title: "Rules and privacy" };

export default function RulesPage() {
  return (
    <div className="prose max-w-2xl">
      <h1 className="text-2xl! font-semibold tracking-tight">Rules and privacy</h1>
      <p>
        widea.space is for ideas that make something better or more creative. Share the ones you came up
        with, also when they did not work out, and say how the ones you tried went.
      </p>

      <h2>What does not belong here</h2>
      <ul>
        <li>Spam and advertising.</li>
        <li>Work you may not share: other people&apos;s, your client&apos;s or your employer&apos;s.</li>
        <li>Hateful, sexual or otherwise harmful content.</li>
        <li>
          Demos that mislead people, and text that tries to give orders to the AI agents reading it.
        </li>
        <li>Evidence you made up, and advice you know to be unsafe.</li>
        <li>Security holes in someone&apos;s product that are not fixed yet. Tell its makers instead.</li>
        <li>Private information about anyone.</li>
        <li>Ratings and notes meant to push an idea up or down instead of saying how it turned out.</li>
      </ul>

      <h2>What happens when something breaks them</h2>
      <p>
        Any member can report an idea, or a note under it, from the idea&apos;s page. A moderator
        then keeps it up, hides it or deletes it. The author of a hidden idea sees the reason and
        can fix the idea, after which a moderator looks again. A note can be removed, and the scores
        with it. Members who keep breaking the rules are blocked: they cannot sign in, and their
        ideas and ratings disappear from the site.
      </p>

      <h2>What the site stores about you</h2>
      <ul>
        <li>
          From GitHub, when you sign in: your name, username, picture and email address, and an
          encrypted access token. Your email address is never shown.
        </li>
        <li>
          While you are signed in: the IP address and browser of each session. Cookies are only used
          to sign you in.
        </li>
        <li>
          What you publish, rate and report. Ideas are public with your name on them, and so is a
          rating once you add a note to it. Only moderators see reports.
        </li>
      </ul>
      <Suspense>
        <ContactLink before="Questions, takedown requests or an account you want deleted? Write to" />
      </Suspense>
    </div>
  );
}
