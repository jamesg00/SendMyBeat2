import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Loader2, Mail, MessageSquare, Shield } from "lucide-react";
import { toast } from "sonner";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import PolicyIcon from "@/components/PolicyIcon";
import { CONTACT_EMAIL, SITE } from "@/lib/seoModel";
import "@/pages/PolicyPages.css";

const Contact = () => {
  const navigate = useNavigate();
  const [inbox, setInbox] = useState(CONTACT_EMAIL);
  const [formEnabled, setFormEnabled] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/contact`)
      .then((res) => {
        if (cancelled) return;
        if (res.data?.email) setInbox(res.data.email);
        if (typeof res.data?.form_enabled === "boolean") setFormEnabled(res.data.form_enabled);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const mail = inbox ? `mailto:${inbox}` : null;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      await axios.post(`${API}/contact`, {
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
      });
      setSent(true);
      setMessage("");
      toast.success("Message sent. We'll get back to you by email.");
    } catch (err) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Couldn't send that. Try emailing us directly.");
    } finally {
      setSending(false);
    }
  };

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
            Questions about the free tools, your account, privacy, or partnerships — send a message. We read every one.
          </p>

          <div className="policy-copy space-y-6 sm:space-y-8">
            <section>
              <h2 className="policy-title mb-3 flex items-center gap-2 text-xl font-semibold sm:mb-4 sm:gap-3 sm:text-2xl">
                <PolicyIcon icon={Mail} />
                <span>Message us</span>
              </h2>
              <p className="text-sm sm:text-base md:text-lg leading-relaxed mb-4">
                Messages go to our business inbox over the same SMTP setup as Beat of the Week
                {inbox ? (
                  <>
                    {" "}
                    (
                    <a className="policy-link" href={mail}>
                      {inbox}
                    </a>
                    ). You can also email that address directly.
                  </>
                ) : (
                  "."
                )}
              </p>

              {formEnabled ? (
                <form className="space-y-4 max-w-xl" onSubmit={onSubmit}>
                  <div className="space-y-2">
                    <Label htmlFor="contact-name">Name</Label>
                    <Input
                      id="contact-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={80}
                      required
                      autoComplete="name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact-email">Your email</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={254}
                      required
                      autoComplete="email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact-message">Message</Label>
                    <Textarea
                      id="contact-message"
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      maxLength={4000}
                      required
                      minLength={10}
                      placeholder="What you need help with, and enough detail to reproduce it if something broke."
                    />
                  </div>
                  <Button type="submit" className="smb-btn smb-btn--pri smb-btn--lg" disabled={sending || sent}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {sent ? "Sent" : sending ? "Sending…" : "Send message"}
                  </Button>
                  {sent ? (
                    <p className="smb-t2 text-sm">
                      Thanks — check your inbox for our reply. Need to send another?{" "}
                      <button type="button" className="policy-link" onClick={() => setSent(false)}>
                        Write again
                      </button>
                    </p>
                  ) : null}
                </form>
              ) : (
                <p className="text-sm sm:text-base">
                  {inbox ? (
                    <>
                      The contact form is temporarily offline. Email{" "}
                      <a className="policy-link" href={mail}>
                        {inbox}
                      </a>{" "}
                      instead.
                    </>
                  ) : (
                    "The contact form is temporarily offline. Please try again later."
                  )}
                </p>
              )}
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
