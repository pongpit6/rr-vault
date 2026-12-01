/** Native disclosure: the whole row is the button, a small chevron on the right shows open / closed. */
export default function PixelSummary({ children, className = '', ...props }) {
  return (
    <summary className={`px-disclosure ${className}`} {...props}>
      <span className="px-disclosure-content">{children}</span>
      <span className="px-disclosure-icon" aria-hidden="true" />
    </summary>
  )
}
