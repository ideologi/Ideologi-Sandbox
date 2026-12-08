import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "../_components/legal-document";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

const SERVICE_PROVIDERS = [
  { label: "Please refer to Alchemy’s at:", href: "https://www.alchemy.com/" },
  {
    label: "Please refer to Amazon Web Services’ at:",
    href: "https://aws.amazon.com/",
  },
  {
    label: "Please refer to Cloudflare’s at:",
    href: "https://www.cloudflare.com/en-gb/privacypolicy/",
  },
  { label: "Please refer to Dash0’s at:", href: "https://app.dash0.com/" },
  {
    label: "Please refer to Privy’s Privacy Policy at:",
    href: "https://www.privy.io/privacy-policy",
  },
  {
    label: "Please refer to Hacken’s Privacy Notice at:",
    href: "https://www.haken.in/privacy-policy",
  },
  {
    label: "Please refer to MoonPay’s Global Privacy Policy at:",
    href: "https://www.moonpay.com/legal/privacy_policy",
  },
  {
    label: "Please refer to Railway’s at:",
    href: "https://railway.com/legal/privacy",
  },
  {
    label: "Please refer to Resend’s at:",
    href: "https://resend.com/security/gdpr",
  },
  { label: "Please refer to Sentry’s at:", href: "https://sentry.io/" },
  {
    label: "Please refer to Sumsub’s Privacy Notice at:",
    href: "https://sumsub.com/privacy-notice-service/",
  },
  {
    label: "Please refer to Vercel’s at:",
    href: "https://vercel.com/legal/privacy-policy",
  },
  {
    label: "Please refer to ZeroDev’s at:",
    href: "https://zerodev.app/privacy",
  },
];

const DATA_TYPES = [
  { type: "Server Log Data", value: "IP, browser type, timestamps" },
  { type: "Cookies", value: "Cookie IDs, session information" },
  { type: "Contact Details", value: "Name, email, subject, message" },
  { type: "Newsletter Data", value: "Name, email address" },
  {
    type: "Event Registration",
    value: "Name, language, company, title, credit card info, preferences",
  },
  {
    type: "Third-Party Data",
    value:
      "Crypto wallet info, KYC, payment details and other data as stated in the privacy policies and/or notices of our contracted third parties (see section 3.1)",
  },
  {
    type: "Social Media Data",
    value:
      "Data from plugins (handled by each social media platform per their respective data and privacy policies.)",
  },
  {
    type: "Initiator and Participant Input",
    value:
      "Information provided by Initiators to establish a Hyperlogue (e.g., a question or premise to be deliberated); answers, inputs, and rankings provided Participants as part of a specific Hyperlogue",
  },
];

const DATA_RETENTION = [
  {
    type: "Server Log Data",
    value:
      "Retained for at least 5 years and not longer than necessary for audits, investigations, or to respond to supervisory authorities",
  },
  {
    type: "Cookies",
    value:
      "Retained for 2 years in operational form; may be kept longer in anonymized form for analytics and product development (5 years)",
  },
  {
    type: "Contact Details",
    value:
      "Retained while user’s account is active, and for 5 years after closure where needed for legal, tax, or financial reporting obligations and to defend legal claims",
  },
  {
    type: "Newsletter Data",
    value:
      "Retained until consent is withdrawn or objection is raised; evidence of consent/opt-out may be stored for up to 5 years after your last marketing interaction",
  },
  {
    type: "Event Registration",
    value:
      "Retained for the applicable commercial, accounting, and tax 5 years after the end of the relevant financial year or business relationship",
  },
  {
    type: "Third-Party Data",
    value:
      "Retained as stated in the privacy policies and/or notices of our contracted third parties (see section 3.1)",
  },
  {
    type: "Social Media Data",
    value:
      "Retained by each social media platform per their respective data and privacy policies",
  },
  {
    type: "Initiator and Participant Input",
    value:
      "Retained while user’s account is active and for up to 5 years after closure where needed for content integrity, enforcement, and dispute resolution",
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" lastUpdated="Page last updated: 12 May 2026">
      <h2>1. General information</h2>
      <p>
        Verein Ideologi, a Swiss Verein, located at MJP Partners AG,
        Bahnhofstrasse 20, 6300 Zug, Switzerland (the “Association”, “we”, or
        “us”) is the operator of any Website published by the Association,
        including, but not limited to, ideologi.org and ideologi.typepad.com (the
        “Websites”).
      </p>
      <p>
        As the operator of the Websites, we take the protection of your personal
        data very seriously. We collect, process, and use your personal data in
        accordance with this privacy policy and in compliance with the Swiss
        Federal Act on Data Protection (“FADP”), the Swiss Ordinance to the
        Federal Act on Data Protection (“OFADP”), and the General European Data
        Protection Regulation (“GDPR”).
      </p>
      <p>
        As the operator of Hyperlogues on Ideologi Websites, we collect data
        through online processes in which users submit, compare, and evaluate
        ideas or proposals in a structured, pairwise format. Data that are
        collected during the creation of these Hyperlogues are governed by
        Creative Commons’ Attribution-NonCommercial-ShareAlike 4.0 International.
      </p>
      <p>
        This privacy policy (“Privacy Policy”) will provide you with information
        about the collection, processing and use of your personal data when using
        the Websites.
      </p>
      <p>
        In case you provide us with the personal data of third persons (such as
        family members or work colleagues) you should make sure that these persons
        are familiar with this Privacy Policy, you should only share their
        personal data if you have permission to do so and ensure that this
        personal data is correct.
      </p>

      <h2>2. Responsible Person</h2>
      <p>
        For any matters, relating to data protection you may contact{" "}
        <a href="mailto:support@ideologi.org">support@ideologi.org</a> in writing
        by e-mail or letter to the following address:
      </p>
      <p>
        Ideologi Association c/o MJP Partners AG, Bahnhofstrasse 20, 6300 Zug,
        Switzerland
        <br />
        Email: <a href="mailto:legal@ideologi.org">legal@ideologi.org</a>
      </p>
      <p>Our representative in the EU according to article 27 GDPR is:</p>
      <p>
        Ideologi Association c/o MJP Partners AG, Bahnhofstrasse 20, 6300 Zug,
        Switzerland
        <br />
        Email: <a href="mailto:legal@ideologi.org">legal@ideologi.org</a>
      </p>

      <h2>3. Data processing in connection with the Websites</h2>
      <h3>3.1 Visiting our Websites</h3>
      <p>
        When you visit our Websites, the hosting and third-party service
        provider(s) of our Websites may automatically collect and store various
        information in server log files that your browser transmits to us. The
        information/data mentioned is neither assigned to specific persons nor
        linked to data from other sources.
      </p>
      <ul>
        {SERVICE_PROVIDERS.map((provider) => (
          <li key={provider.href}>
            {provider.label}{" "}
            <a href={provider.href} target="_blank" rel="noopener noreferrer">
              {provider.href}
            </a>
          </li>
        ))}
      </ul>
      <p>
        Any collection and processing of this technical data is for the purpose of
        enabling the use of our Websites, continuously ensuring system security
        and stability, optimising our Websites, and for internal statistical
        purposes. This is our legitimate interest in the processing of data in the
        sense of Art. 6 Par. 1 lit. f GDPR.
      </p>
      <p>
        Furthermore, the IP addresses may be evaluated, together with other data,
        in case of attacks on the network infrastructure or other unauthorised use
        or misuse of the Websites, for the purpose of intelligence and protection,
        and if appropriate, used in criminal proceedings for identification and
        civil and criminal proceedings against the relevant users. This is our
        legitimate interest in the processing of data in the sense of Art. 6 Par.
        1 lit. f GDPR.
      </p>

      <h3>3.2 Use of Website Cookies</h3>
      <p>
        The Websites may use cookies. Cookies are text files that are stored in a
        computer system via an Internet browser. More detailed information on
        cookies and how they work can be found at: http://www.allaboutcookies.org.
      </p>
      <p>
        Many Internet sites and servers use cookies. Many cookies contain a
        so-called cookie ID. A cookie ID is a unique identifier of the cookie. It
        consists of a character string through which Internet pages and servers
        can be assigned to the specific Internet browser in which the cookie was
        stored. This allows visited Internet sites and servers to differentiate
        the individual browser of the data subject from other Internet browsers
        that contain other cookies. A specific Internet browser can be recognized
        and identified using the unique cookie ID.
      </p>
      <p>
        Through the use of cookies, the Association may provide the users of the
        Websites with more user-friendly services that would not be possible
        without the cookie setting. Cookies may allow us, as previously mentioned,
        to recognize our Website users. The purpose of this recognition is to make
        it easier for users to utilize our Websites. The Website user that uses
        cookies,does not have to enter access data each time the Website is
        accessed, because this is taken over by the Website, and the cookie is thus
        stored on the user’s computer system.
      </p>
      <p>
        You may, at any time, prevent the setting of cookies through our Websites
        by means of a corresponding setting of the Internet browser used, and may
        thus permanently deny the setting of cookies. Furthermore, previously set
        cookies may be deleted at any time via an Internet browser or other
        software programs. This is possible in all popular Internet browsers. If
        the data subject deactivates the setting of cookies in the Internet browser
        used, it may not be possible to use all the functions of our Websites.
      </p>
      <p>
        For detailed information on the cookies we use and the purposes for which
        we use them, see our Cookie Policy.
      </p>

      <h3>3.3 Contact possibility via the Websites</h3>
      <p>
        You may contact us via our Websites’ contact page or by e-mail to the
        following e-mail address:{" "}
        <a href="mailto:contact@ideologi.org">contact@ideologi.org</a>. For this,
        we may require the following information: Name, Subject, E-Mail address,
        message.
      </p>
      <p>
        We use this data, which you may give voluntarily, only in order to answer
        your contact question or to reply to your e-mail in the best possible
        manner. Therefore, the processing of this data is in our legitimate
        interest in accordance with Art. 6 Par. 1 lit. f GDPR and you have provided
        consent in accordance with Art. 6 Par. 1 lit. a GDPR.
      </p>

      <h3>3.4 Registration for our newsletter (if relevant)</h3>
      <p>
        The receipt of our newsletter requires registration. For this you must
        provide your name and e-mail address. By registering, you give us your
        consent to process the given data in order to periodically send the
        newsletter to the address you have given. This consent constitutes the
        legal basis for our processing of your e-mail address in the sense of Art.
        6 Par. 1 lit. a GDPR. All information gathered this way will never be
        passed on or sold to any third party.
      </p>
      <p>
        At the end of each newsletter a link is provided by means of which you can
        unsubscribe at any time. After unsubscribing your personal data will be
        deleted.
      </p>

      <h3>3.5 Social Media</h3>
      <p>
        We may use plug-ins from social networks such as Instagram, GitHub,
        YouTube, Reddit, Twitter, StackExchange, Farcaster, BlueSky, Mastodon, or
        Meetups on our Websites. When you activate them by clicking on them, the
        operators of the respective social networks may record that you are on our
        Websites and may use this information. This processing of your personal
        data lays in the responsibility of these individual social media platforms
        and occurs according to their privacy policy. Please check with these
        individual social media platforms regarding their privacy policies. The
        Association is not responsible for data collected by these individual
        social media platforms. We only use these platforms to inform our
        community of updates and answer user questions.
      </p>

      <h3>3.6 Event Registration</h3>
      <p>
        To register for any event organized by the Association through our
        Websites, we may require the following registration data: First and last
        name, language, company affiliation, company title, credit card
        information, e-mail address.
      </p>
      <p>
        We may use this information as well as other information you voluntarily
        provide (e.g. preferences, comments) only in order to execute the
        reservation agreement, unless otherwise stated in this Privacy Policy or
        you have not specifically consented thereto. We may process the data by
        name in order to record your reservation as you have requested, to contact
        you in case of a question or problem and to ensure correct payment.
      </p>
      <p>
        The legal basis for the data processing for this purpose lies in the
        fulfillment of an agreement in accordance with Art. 6 Par. 1 lit. b GDPR.
      </p>

      <h3>3.7 Data Types We Collect</h3>
      <p>
        During the normal course of operating the Websites, we may collect and
        store the following data in various forms. Specific data types needed for
        operation of the Websites may change periodically due to unforeseen
        factors (e.g., technical requirements, regulatory changes, contractual
        revisions, business model changes). These changes will be communicated per
        section 10 below.
      </p>
      <table>
        <thead>
          <tr>
            <th>Data Type</th>
            <th>Examples</th>
          </tr>
        </thead>
        <tbody>
          {DATA_TYPES.map((row) => (
            <tr key={row.type}>
              <td>{row.type}</td>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>3.8 Data Retention</h3>
      <p>
        Our Websites require certain data be retained for distinct periods of
        time, either due to operational needs or regulatory requirements In the
        markets we serve. Below provides an overview of the main categories of
        personal data we process and how long we retain them before deletion. Any
        changes to these data types and their retention will be communicated per
        section 10 below.
      </p>
      <table>
        <thead>
          <tr>
            <th>Data Type</th>
            <th>Retention Period</th>
          </tr>
        </thead>
        <tbody>
          {DATA_RETENTION.map((row) => (
            <tr key={row.type}>
              <td>{row.type}</td>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>4. Other parties who have access to information we collect</h2>
      <p>
        With the exception of the provider(s) of our Websites, we do not make your
        personal data available to third parties unless you have expressly
        consented to it, if we are legally obligated to, or if this is necessary to
        enforce our rights concerning a contractual relationship.
      </p>
      <p>
        Personal data collected via the Websites may be passed on to and/or
        accessed by the Website service provider(s). The Websites may be hosted on
        servers in the US. The transfer of data is for the purpose of providing and
        maintaining the functionality of our Websites. This is our legitimate
        interest in the sense of Art. 6 Par. 1 lit f GDPR.
      </p>
      <p>
        If you pay by credit card through the Websites, we may forward your credit
        card information to the credit card issuer and the credit card acquirer. If
        you choose to pay by credit card, you may be asked to provide all the
        necessary information. The legal basis for passing on the data lies in the
        fulfillment of an agreement in the sense of Art. 6 Par. Lit. b GDPR.
      </p>

      <h2>5. International transfer of personal data</h2>
      <p>
        We are entitled to transfer your personal data to third parties abroad for
        the purposes of the data processing described in this Privacy Policy. This
        concerns especially the following receiver(s):
      </p>
      <ul>
        <li>Our Websites service providers; and/or</li>
        <li>
          E-commerce providers such as payment solution providers to assist us in
          the processing of your online payments.
        </li>
      </ul>
      <p>
        They are obliged to protect data privacy to the same extent as Ideologi.
        If the level of data protection in a given country does not correspond to
        the Swiss and European data protection level, we contractually ensure that
        the protection of your personal data corresponds to that in Switzerland and
        the EU at all times by concluding agreements using the standard contractual
        clauses and complying with the GDPR.
      </p>

      <h2>6. Data security</h2>
      <p>
        We use appropriate technical and organizational security measures to
        protect your stored personal data against manipulation, partial or complete
        loss, and unauthorized access by third parties. Our security measures are
        continuously being improved in line with technical developments.
      </p>
      <p>
        Please note that any data transmission on the Internet (e.g., communication
        by e-mail) is generally not secure and we accept no liability for data
        transmitted to us via the Internet. Unfortunately, absolute protection is
        not technically possible.
      </p>
      <p>
        This information does not apply to the Websites of third parties and the
        corresponding links given on our Websites. The Association assumes no
        responsibility and liability for these.
      </p>

      <h2>7. Your Rights regarding your data</h2>
      <h3>7.1 Right to confirmation</h3>
      <p>
        You have the right to obtain confirmation from the Association as to
        whether or not personal data concerning you is being processed. If you wish
        to avail yourself of this right of confirmation, you may, at any time,
        contact the person responsible as stated in section 1 of this Privacy
        Policy.
      </p>
      <h3>7.2 Right to access</h3>
      <p>
        You have the right to obtain from the Association free information about
        your personal data stored at any time and a copy of this information.
        Furthermore, you will have access to the following information:
      </p>
      <ul>
        <li>the purposes of the processing;</li>
        <li>the categories of personal data concerned;</li>
        <li>
          the recipients or categories of recipients to whom the personal data
          have been or will be disclosed, in particular recipients in third
          countries or international organizations;
        </li>
        <li>
          where possible, the envisaged period for which the personal data will be
          stored, or, if not possible, the criteria used to determine that period;
        </li>
        <li>
          the existence of the right to request from the Association rectification
          or erasure of personal data, or restriction of processing of personal
          data concerning you, or to object to such processing;
        </li>
        <li>
          the existence of the right to lodge a complaint with a supervisory
          authority;
        </li>
        <li>
          where the personal data are not collected directly from you, any
          available information as to their source; and
        </li>
        <li>
          the existence of automated decision-making, including profiling, referred
          to in Article 22(1) and (4) of the GDPR and, at least in those cases,
          meaningful information about the logic involved, as well as the
          significance and envisaged consequences of such processing for you.
        </li>
      </ul>
      <p>
        If you wish to avail yourself of this right of access, you may at any time
        contact the person responsible as stated in section 1 of this Privacy
        Policy.
      </p>
      <h3>7.3 Right to rectification</h3>
      <p>
        You have the right to obtain from the Association, without undue delay, the
        rectification of inaccurate personal data concerning you. Taking into
        account the purposes of the processing, you shall have the right to have
        incomplete personal data completed, including by means of providing a
        supplementary statement. If you wish to exercise this right to
        rectification, you may, at any time, contact the person responsible as
        stated in section 1 of this Privacy Policy.
      </p>
      <h3>7.4 Right to erasure (right to be forgotten)</h3>
      <p>
        You have the right to obtain from the Association the erasure of personal
        data concerning you as soon as possible, and the Association shall have the
        obligation to erase personal data without undue delay where one of the
        following grounds applies:
      </p>
      <ul>
        <li>
          The personal data is no longer necessary in relation to the purposes for
          which they were collected or otherwise processed;
        </li>
        <li>
          You withdraw consent to which the processing is based according to point
          (a) of Article 6(1) of the GDPR, or point (a) of Article 9(2) of the
          GDPR, and where there is no other legal ground for the processing;
        </li>
        <li>
          The data subject objects to the processing pursuant to Article 21(1) of
          the GDPR and there are no overriding legitimate grounds for the
          processing, or the data subject objects to the processing pursuant to
          Article 21(2) of the GDPR;
        </li>
        <li>The personal data has been unlawfully processed;</li>
        <li>
          The personal data must be erased for compliance with a legal obligation
          in accordance with the applicable law to which the Association is subject;
          and/or
        </li>
        <li>
          The personal data has been collected in relation to the offer of
          information society services referred to in Article 8(1) of the GDPR.
        </li>
      </ul>
      <p>
        If any one of the aforementioned reasons applies, and you wish to request
        the erasure of personal data stored by the Association, you may at any time
        contact the person responsible as stated in section 1 of this Privacy
        Policy. The person responsible at the Association shall promptly ensure that
        the erasure request is complied with as soon as possible.
      </p>
      <h3>7.5 Right to restriction of processing</h3>
      <p>
        You have the right to obtain from the Association restriction of processing
        where one of the following applies:
      </p>
      <ul>
        <li>
          the accuracy of the personal data is contested by you, for a period
          enabling the Association to verify the accuracy of the personal data;
        </li>
        <li>
          the processing is unlawful and you oppose the erasure of the personal data
          and requests instead the restriction of their use instead;
        </li>
        <li>
          the Association no longer needs the personal data for the purposes of the
          processing, but it is required by you for the establishment, exercise, or
          defense of legal claims; and/or
        </li>
        <li>
          the data subject has objected to processing pursuant to Article 21(1) of
          the GDPR pending the verification whether the legitimate grounds of the
          Association override those of the data subject.
        </li>
      </ul>
      <p>
        If any one of the aforementioned conditions is met, and you wish to request
        the restriction of the processing of personal data stored by the
        Association, you may at any time contact the Association’s responsible
        person. The person responsible will arrange the restriction of the
        processing.
      </p>
      <h3>7.6 Right to object</h3>
      <p>
        You have the right to object, on grounds relating to your particular
        situation, at any time, to the processing of personal data concerning you,
        which is based on point (e) or (f) of Article 6(1) of the GDPR. This also
        applies to profiling based on these provisions.
      </p>
      <p>
        The Association shall no longer process the personal data in the event of
        the objection, unless the Association can demonstrate reasonable grounds for
        the processing, which override the interests, rights and freedoms of you, or
        for the establishment, exercise or defense of legal claims. In order to
        exercise the right to object, you may directly contact the person
        responsible.
      </p>
      <h3>7.7 Automated individual decision-making, including profiling</h3>
      <p>
        You have the right not to be subject to a decision based solely on automated
        processing, including profiling, which produces legal effects concerning
        you, or similarly significantly affects you, as long as the decision (1) is
        not necessary for entering into, or the performance of, a contract between
        you and the Association, or (2) is not authorized by the applicable law and
        which also lays down suitable measures to safeguard your rights and freedoms
        and legitimate interests, or (3) is not based on your explicit consent.
      </p>
      <p>
        If the decision (1) is necessary for entering into, or the performance of, a
        contract between you and the Association, or (2) it is based on your explicit
        consent, the Association shall implement suitable measures to safeguard your
        rights and freedoms and legitimate interests, at least the right to obtain
        human intervention on the part of the controller, to express their point of
        view and contest the decision.
      </p>
      <p>
        Please note that the Association does not use automatic decision-making, but
        we may use profiling according to these Privacy Policy rules.
      </p>
      <h3>7.8 Right to withdraw data protection consent</h3>
      <p>
        You have the right to withdraw your consent to processing of your personal
        data at any time. If you wish to exercise the right to withdraw the consent,
        you may at any time directly contact the responsible person as stated in
        section 1.
      </p>

      <h2>8. Duration of the storage</h2>
      <p>
        The Association will process and store the personal data of the data subject
        only for the period necessary to achieve the purpose of storage, or as far
        as this is granted by the applicable laws or regulations. If the storage
        purpose is not applicable, or if a storage period prescribed by the
        applicable laws expires, the personal data is routinely erased in accordance
        with the legal requirements.
      </p>

      <h2>9. Minors</h2>
      <p>
        Per our <Link href="/legal/terms">Terms of Use</Link>, a minor cannot use
        Ideologi’s services, and every user must be at least 18 years of age and of
        the legal majority age in their country or jurisdiction of residence. The
        Association does not knowingly collect or use any personal data from minors.
        If a minor provides us with their information, we will follow the regulations
        of the relevant jurisdiction for reporting the event and take appropriate
        measures with that personal data to remain in compliance (e.g., deletion).
      </p>

      <h2>10. Updates to our Privacy Policy</h2>
      <p>
        The Association may update this Privacy Policy from time to time and inform
        you on the Websites that the policy has been amended. The current version of
        the Privacy Policy, as published on our Website, is applicable. With each
        update to our policies, we will note which sections have been updated.
      </p>

      <h2>11. More information about privacy regulations</h2>
      <p>For more information on applicable privacy regulations, you may refer to:</p>
      <ul>
        <li>
          EU General Data Protection Regulation:{" "}
          <a
            href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=uriserv:OJ.L_.2016.119.01.0001.01.ENG"
            target="_blank"
            rel="noopener noreferrer"
          >
            https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=uriserv:OJ.L_.2016.119.01.0001.01.ENG
          </a>
        </li>
        <li>
          Swiss Federal Act on Data Protection:{" "}
          <a
            href="https://www.admin.ch/opc/en/classified-compilation/19920153/index.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            https://www.admin.ch/opc/en/classified-compilation/19920153/index.html
          </a>
        </li>
        <li>
          Swiss Ordinance to the Federal Act on Data Protection:{" "}
          <a
            href="https://www.admin.ch/opc/en/classified-compilation/19930159/index.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            https://www.admin.ch/opc/en/classified-compilation/19930159/index.html
          </a>
        </li>
      </ul>
      <p>
        Please do not hesitate to contact us if you have any questions regarding
        this Privacy Policy by contacting us at{" "}
        <a href="mailto:legal@ideologi.org">legal@ideologi.org</a>.
      </p>
    </LegalDocument>
  );
}
