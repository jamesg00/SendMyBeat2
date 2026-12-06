import { Link } from "react-router-dom";
import { TOOL_PAGES, TRENDING_PAGE } from "@/lib/seoModel";
import { useI18n } from "@/lib/i18n";
import LanguagePicker from "@/components/LanguagePicker";

// Tool and trending link names come from seoModel and stay English (they name English SEO pages).
const Footer = () => {
  const { t } = useI18n();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="app-footer mt-auto">
      <div className="app-footer-row">
        <span className="app-footer-title smb-wordmark">SENDMYBEAT</span>
        <nav className="app-footer-links" aria-label={t("shell.footerAria")}>
          <Link to="/free-tag-generator" className="app-footer-link">{t("shell.footerFreeTagGenerator")}</Link>
          {Object.entries(TOOL_PAGES).map(([path, tool]) => (
            <Link key={path} to={path} className="app-footer-link">{tool.nav}</Link>
          ))}
          <Link to="/type-beat-tags" className="app-footer-link">{t("shell.footerTypeBeatTags")}</Link>
          <Link to={TRENDING_PAGE.path} className="app-footer-link">{TRENDING_PAGE.nav}</Link>
          <Link to="/blog" className="app-footer-link">{t("shell.footerBlog")}</Link>
          <Link to="/about" className="app-footer-link">{t("shell.footerAbout")}</Link>
          <Link to="/contact" className="app-footer-link">{t("shell.footerContact")}</Link>
          <Link to="/privacy-policy" className="app-footer-link">{t("shell.footerPrivacy")}</Link>
          <Link to="/terms" className="app-footer-link">{t("shell.footerTerms")}</Link>
          <a
            href="https://www.youtube.com/@deadat1897"
            target="_blank"
            rel="noopener noreferrer"
            className="app-footer-link"
          >
            YouTube
          </a>
        </nav>
        <LanguagePicker variant="compact" className="app-footer-lang" />
        <p className="app-footer-text">&copy; {currentYear} SendMyBeat</p>
      </div>
    </footer>
  );
};

export default Footer;
