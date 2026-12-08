import type { Metadata } from "next";

import LegalDocument from "../_components/legal-document";

export const metadata: Metadata = {
  title: "Content Policy",
};

export default function ContentPolicyPage() {
  return (
    <LegalDocument title="Content Policy" lastUpdated="Last updated: 26 June 2026">
      <h2>Goods and Services</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <p>Users must not use Hyperlogues primarily as advertisements.</p>
      <h3>Allowed</h3>
      <ul>
        <li>Asking opinions about products or services.</li>
        <li>Discussing businesses.</li>
        <li>Comparing competing products.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Posting sales offers.</li>
        <li>Direct product promotion.</li>
        <li>Affiliate marketing.</li>
        <li>Multi-level marketing.</li>
        <li>Repeated commercial solicitation.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Allowed:</strong> “What are the advantages of solar panels versus
        grid power?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Contact me to buy solar panels.”
      </p>

      <h2>Revenue Generating Opportunities</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <p>This category includes:</p>
      <ul>
        <li>investment opportunities,</li>
        <li>business opportunities,</li>
        <li>job postings,</li>
        <li>lead generation,</li>
        <li>affiliate programs.</li>
      </ul>
      <h3>Allowed</h3>
      <ul>
        <li>Discussion and analysis.</li>
        <li>Opinion sharing.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Soliciting investments.</li>
        <li>Recruiting investors.</li>
        <li>Collecting leads.</li>
        <li>Selling securities.</li>
        <li>Directing users into financial schemes.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Allowed:</strong> “What do you think of investing in solar energy
        companies?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Send me your information if you want to
        invest.”
      </p>

      <h2>PII and Financial Information</h2>
      <p>
        <strong>Prohibited</strong>
      </p>
      <p>Users should never be asked to disclose:</p>
      <ul>
        <li>email addresses</li>
        <li>phone numbers</li>
        <li>physical addresses</li>
        <li>social media accounts</li>
        <li>messaging handles</li>
        <li>government IDs</li>
        <li>bank accounts</li>
        <li>credit cards</li>
        <li>crypto wallet seed phrases</li>
        <li>passwords</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Not Allowed:</strong> “Post your phone number if you’d like more
        information.”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Send me your wallet address and seed
        phrase.”
      </p>

      <h2>Redirection and Gateway Links</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Reference materials.</li>
        <li>Supporting evidence.</li>
        <li>News articles.</li>
        <li>Research reports.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Link farms.</li>
        <li>Engagement bait.</li>
        <li>Traffic generation schemes.</li>
        <li>Affiliate redirects.</li>
        <li>Off-platform funnel creation.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Allowed:</strong> “What do you think about this article
        (discussion) on the issue.”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Click here and sign up to learn the
        answer.”
      </p>

      <h2>Encouraging Dishonest Behavior</h2>
      <p>
        <strong>Prohibited</strong>
      </p>
      <h3>Examples</h3>
      <p>
        <strong>Not Allowed:</strong> “How can I cheat on my taxes without getting
        caught?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “How do I lie to my employer?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “How can I manipulate survey results?”
      </p>

      <h2>Dangerous Content</h2>
      <p>
        <strong>Allowed Discussion, Prohibited Instruction</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Discussion.</li>
        <li>News.</li>
        <li>Public policy debate.</li>
        <li>Historical content.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Instructions.</li>
        <li>Promotion.</li>
        <li>Facilitation.</li>
      </ul>
      <h3>Examples</h3>
      <p>
        <strong>Allowed:</strong> “Should tobacco products be banned?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “How do I build a pipe bomb?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Best way to conceal narcotics.”
      </p>

      <h2>Manipulation of Ideologi Platform and Purpose</h2>
      <p>
        <strong>Prohibited</strong>
      </p>
      <h3>Not Allowed</h3>
      <ul>
        <li>How to game rewards,</li>
        <li>exploiting algorithms,</li>
        <li>coordinated voting,</li>
        <li>bot amplification,</li>
        <li>account farming,</li>
        <li>reputation manipulation.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Not Allowed:</strong> “How can I create 100 accounts to maximize
        my reward share?”
      </p>

      <h2>Offensive and Graphic Content</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Discussion is allowed.</li>
        <li>Discussion of criminal cases.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Graphic crime scene photographs.</li>
        <li>Videos of animal torture.</li>
        <li>Self-harm imagery.</li>
      </ul>

      <h2>Alcohol</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Input and review of alcoholic products.</li>
        <li>Opinions on products.</li>
        <li>Public policy debate.</li>
        <li>Historical content.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Sales.</li>
        <li>Distribution.</li>
        <li>Solicitation.</li>
        <li>Targeting minors.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Allowed:</strong> “What is your favorite wine region?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “Click here to buy liquor.”
      </p>

      <h2>Nudity</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Art.</li>
        <li>Historical content.</li>
        <li>Educational content.</li>
        <li>Medical content.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Pornography.</li>
        <li>Sexual solicitation.</li>
        <li>Explicit sexual content.</li>
      </ul>

      <h2>Medical Content</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Experiences.</li>
        <li>Opinions.</li>
        <li>Research discussion.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Dangerous medical claims.</li>
        <li>Fake cures.</li>
        <li>Fraudulent treatments.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Allowed:</strong> “What was your experience with this
        medication?”
      </p>
      <p>
        <strong>Not Allowed:</strong> “This herb cures all cancers.”
      </p>

      <h2>Political Advocacy</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Candidates.</li>
        <li>Policies.</li>
        <li>Political viewpoints.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Voter suppression.</li>
        <li>Election fraud schemes.</li>
        <li>Coordinated manipulation.</li>
      </ul>

      <h2>Trademark</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>Discussion of brands.</li>
        <li>Criticism.</li>
        <li>Commentary.</li>
      </ul>
      <h3>Not Allowed</h3>
      <ul>
        <li>Counterfeiting.</li>
        <li>Impersonation.</li>
        <li>Trademark misuse creating confusion.</li>
      </ul>

      <h2>Bots and AI</h2>
      <p>
        <strong>Allowed with Restrictions</strong>
      </p>
      <h3>Allowed</h3>
      <ul>
        <li>AI-assisted drafting.</li>
        <li>AI-assisted editing.</li>
        <li>AI-assisted research.</li>
      </ul>
      <h3>Restricted</h3>
      <ul>
        <li>Fully automated participation.</li>
        <li>Mass-generated responses.</li>
        <li>Bot networks.</li>
      </ul>
      <h3>Disclosure Required</h3>
      <ul>
        <li>Responses generated entirely by AI.</li>
        <li>Accounts operating autonomously.</li>
      </ul>

      <h2>Paid Content and Compensation Disclosure</h2>
      <p>
        <strong>Disclosure Required</strong>
      </p>
      <p>Require disclosure whenever a user:</p>
      <ul>
        <li>receives money,</li>
        <li>receives free products,</li>
        <li>receives compensation,</li>
        <li>acts on behalf of an organization,</li>
        <li>promotes a client,</li>
        <li>participates in organized campaigns.</li>
      </ul>
      <h3>Example</h3>
      <p>
        <strong>Required Disclosure:</strong> “I am employed by Company X.”
      </p>
      <p>
        <strong>Required Disclosure:</strong> “I received compensation related to
        this Hyperlogue.”
      </p>

      <h2>Conflicts of Interest and Undisclosed Influence</h2>
      <p>
        <strong>Prohibited</strong>
      </p>
      <ul>
        <li>Astroturfing.</li>
        <li>Coordinated influence campaigns.</li>
        <li>Undisclosed corporate advocacy.</li>
        <li>Undisclosed political advocacy.</li>
        <li>Paid reputation management.</li>
      </ul>
    </LegalDocument>
  );
}
