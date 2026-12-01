import React from "react";

// The SendMyBeat wordmark: the app icon's S leading into the full name, as one logo.
// Two files so the gradient suits the background; CSS shows the one that matches the theme.
const BrandLogo = ({ className = "" }) => (
  <span className={`smb-logo ${className}`.trim()} aria-hidden="true">
    <img src="/logo-wordmark.svg" className="smb-logo-img smb-logo-img--dark" alt="" width="230" height="22" />
    <img src="/logo-wordmark-light.svg" className="smb-logo-img smb-logo-img--light" alt="" width="230" height="22" />
  </span>
);

export default BrandLogo;
