export default function LoadingScreen({
  message = 'Preparing your workspace',
}) {
  return (
    <main
      className="cc-loading-screen"
      role="status"
      aria-live="polite"
    >
      <div className="cc-loading-content">
        <img
          className="cc-loading-logo"
          src="/codecommons-logo.png"
          alt=""
        />

        <h1>
          Code<span>Commons</span>
        </h1>

        <div
          className="cc-loading-track"
          aria-hidden="true"
        >
          <div className="cc-loading-signal" />
        </div>

        <p className="cc-loading-message">
          {message}…
        </p>

        <p className="cc-loading-tagline">
          For anyone, from anywhere, willing to learn.
        </p>
      </div>
    </main>
  )
}
