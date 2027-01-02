import SiteLink from "./SiteLink";

export default function Brand({ to = "/" }) {
  return <SiteLink to={to} className="site-brand" aria-label="LoadPool home">
    <span className="site-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="none"><path d="M7 9h8l-4 8h8l-4 8H7l4-8H5l2-8Z" fill="currentColor"/><path d="M22 9h8l-4 8h5l-4 8h-8l4-8h-5l4-8Z" fill="currentColor"/></svg>
    </span>
    <span>LoadPool</span>
  </SiteLink>;
}
