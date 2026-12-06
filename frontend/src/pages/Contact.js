import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, MessageSquare, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import PolicyIcon from "@/components/PolicyIcon";
import { CONTACT_EMAIL, SITE } from "@/lib/seoModel";
import "@/pages/PolicyPages.css";

const Contact = () => {
  const navigate = useNavigate();
  const mail = `mailto:${CONTACT_EMAIL}`;

  return (
    <div className="policy-shell">
      <div className="policy-wrap container mx-auto px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8">
        <div className="policy-header mb-6 sm:mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(-1)}
            className="policy-back-btn flex items-center gap-1 text-sm transition-transform hover:scale-105 sm:gap-2 sm:text-base"
          >
            <ArrowLeft className="w-3 h-3 sm:w-4 sm:h-4" />
            Back
          </Button>
        </div>

        <div className="policy-card p-4 sm:p-6 md:p-8 lg:p-12">
          <h1 className="policy-title text-center text-2xl font-bold mb-3 sm:mb-4 sm:text-3xl md:text-4xl">
            Contact <span className="u-grad-text">SendMyBeat</span>
          </h1>
          <p className="policy-muted mb-8 px-2 text-center text-sm sm:mb-12 sm:text-base md:text-lg">
            Questions about the free tools, your account, privacy, or partnerships — email us. We read every message.
          </p>

          <div className="policy-copy space-y-6 sm:space-y-8">
            <section>
              <h2 className="policy-title mb-3 flex items-center gap-2 text-xl font-semibold sm:mb-4 sm:gap-3 sm:text-2xl">
                <PolicyIcon icon={Mail} />
                <span>Email</span>
              </h2>
              <p className="text-sm sm:text-base md:text-lg leading-relaxed mb-3">
                Write to{" "}
                <a className="policy-link" href={mail}>
                  {CONTACT_EMAIL}
                </a>
                . Include your account email if you have one, and enough detail for us to reproduce the issue (what you
                typed, what you expected, what happened instead).
              </p>
              <p>
                <a className="smb-btn smb-btn--pri smb-btn--lg" href={mail}>
                  Email {CONTACT_EMAIL}
                </a>
              </p>
            </section>

            <section>
              <h2 className="policy-title mb-3 flex items-center gap-2 text-xl font-semibold sm:mb-4 sm:gap-3 sm:text-2xl">
                <PolicyIcon icon={MessageSquare} />
                <span>What we can help with</span>
              </h2>
              <ul className="ml-6 list-disc space-y-2 text-sm sm:text-base">
                <li>Free tools (tags, titles, descriptions, hashtags, tag counter, MP3 uploader)</li>
                <li>Account, billing, Plus or Pro plans</li>
                <li>Privacy or data requests (access, deletion, YouTube disconnect)</li>
                <li>Bug reports and product feedback</li>
                <li>Partnership or press questions</li>
              </ul>
            </section>

            <section>
              <h2 className="policy-title mb-3 flex items-center gap-2 text-xl font-semibold sm:mb-4 sm:gap-3 sm:text-2xl">
                <PolicyIcon icon={Shield} />
                <span>Policies and tools</span>
              </h2>
              <p className="text-sm sm:text-base md:text-lg leading-relaxed mb-3">
                SendMyBeat is run from {SITE.replace(/^https:\/\//, "")}. Before you write, these pages may already
                answer the question:
              </p>
              <p className="ftg-links flex flex-wrap gap-x-4 gap-y-2 text-sm sm:text-base">
                <Link to="/about" className="policy-link">
                  About
                </Link>
                <Link to="/privacy-policy" className="policy-link">
                  Privacy policy
                </Link>
                <Link to="/terms" className="policy-link">
                  Terms
                </Link>
                <Link to="/free-tag-generator" className="policy-link">
                  Free tag generator
                </Link>
                <Link to="/blog" className="policy-link">
                  Producer blog
                </Link>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;
