import type { Metadata } from "next";
import LegalDoc from "@/components/LegalDoc";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What this website collects when you book a call or ask for a callback, why, and how to ask for it to be corrected or deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalDoc
      title={
        <>
          Privacy <em>policy.</em>
        </>
      }
      updated="December 2026"
      sections={[
        {
          title: "What we collect, and when",
          body: (
            <>
              <p>
                You can read every page of this website, use the fee tools and search it without giving us any
                information about yourself.
              </p>
              <p>
                If you book a call, we collect your first and last name, phone number, email address, a broad topic
                (for example &ldquo;wills and trusts&rdquo;), your preferred language and the time you chose. If you
                ask for a callback, we collect your first name, phone number, topic and language.
              </p>
              <p>
                We do not ask for the facts of your matter, documents or the names of other people through this
                website, and we ask you not to send them until the firm has confirmed in writing that it represents
                you.
              </p>
            </>
          ),
        },
        {
          title: "How we use it",
          body: (
            <>
              <p>
                We use these details to place and confirm your call, to send the confirmation and reminder emails for
                it, to let you move or cancel it, and to return a callback. We do not sell or rent your information
                and we do not use it for advertising.
              </p>
              <p>
                After a booked call the office notes whether it took place. When a visitor holds a time, the website
                also counts that a booking was started, with the day and the topic and nothing that says who it was.
                The firm uses these counts to see how its booking page is working.
              </p>
              <p>
                Booking a call or asking for a callback does not create an attorney-client relationship. The firm still
                treats what a prospective client tells it with care.
              </p>
            </>
          ),
        },
        {
          title: "Cookies and tools in your browser",
          body: (
            <>
              <p>
                The booking page sets one cookie, which lasts a day. It keeps the time you are holding reserved for you
                while you enter your details. The page also keeps your booking reference in the browser tab so you can
                move or cancel the call; it is cleared when you close the tab.
              </p>
              <p>
                This website does not load advertising trackers or social-media pixels. The fee builder and the search
                box run entirely in your browser: what you tick or type there is not sent to us.
              </p>
            </>
          ),
        },
        {
          title: "Who else handles it",
          body: (
            <>
              <p>
                The website is hosted by a hosting provider, booking records are kept in a managed database in the
                United States, and appointment emails are sent through an email delivery service. These providers
                process the information only to run those services for the firm. Like most websites, the host keeps
                short-lived technical logs such as IP address and browser type.
              </p>
              <p>
                Links to other websites, including MilestoneTitleFL.com, TrusteeClear and Google Maps, take you to
                services with their own privacy policies. {SITE.titleCompany} is a separate company; this website does
                not pass your information to it.
              </p>
            </>
          ),
        },
        {
          title: "How long we keep it",
          body: (
            <p>
              Booking and callback records are kept for as long as they are needed to arrange the call and for the
              firm&apos;s ordinary record keeping, and are then deleted or archived as the rules that govern lawyers
              require.
            </p>
          ),
        },
        {
          title: "Your choices",
          body: (
            <p>
              You may ask to see, correct or delete the information this website holds about you by calling the
              office. You can cancel a booked call from the link in your confirmation email.
            </p>
          ),
        },
        {
          title: "Changes to this policy",
          body: <p>If this policy changes, the new version is posted on this page with a new date.</p>,
        },
      ]}
    />
  );
}
