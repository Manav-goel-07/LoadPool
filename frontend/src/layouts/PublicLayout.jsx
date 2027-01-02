import PublicHeader from "../components/public/PublicHeader";
import PublicFooter from "../components/public/PublicFooter";

export default function PublicLayout({ path, children }) {
  return <div className="public-site">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <PublicHeader path={path} />
    <main id="main-content">{children}</main>
    <PublicFooter />
  </div>;
}
