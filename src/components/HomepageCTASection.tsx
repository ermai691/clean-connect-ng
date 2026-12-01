export function HomepageCTASection({ onBook }: { onBook: () => void }) {
  return (
    <section className="home-cta-wrap">
      <div className="container-x">
        <div className="home-cta">
          <div>
            <h2>Ready for a Sparkling Space?</h2>
            <p>
              Let CleanConnect take care of your cleaning and laundry needs. Book your service
              today.
            </p>
          </div>
          <button type="button" className="btn btn-accent" onClick={onBook}>
            <i className="fas fa-pen" /> Book Now
          </button>
        </div>
      </div>
    </section>
  );
}
