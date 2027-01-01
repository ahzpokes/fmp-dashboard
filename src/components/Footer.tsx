const Footer = () => {
  return (
    <footer
      className="border-t theme-border mt-auto"
      style={{ backgroundColor: 'var(--bg-card-alt)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 sm:py-5 text-xs theme-text-muted space-y-1.5">
        <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          © European Organisation for the Safety of Air Navigation (EUROCONTROL)
        </p>
        <p className="hidden sm:block">
          This data is published by the EUROCONTROL Aviation Intelligence Unit in the interest of the exchange of information.
          It may be copied in whole or in part providing that this copyright notice and disclaimer are included.
          The information may not be modified without prior written permission from the EUROCONTROL Aviation Intelligence Unit.
        </p>
        <p className="hidden sm:block italic">
          The information does not necessarily reflect the official views or policy of EUROCONTROL,
          which makes no warranty, either implied or express, for the information contained in this document,
          including its accuracy, completeness or usefulness.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
