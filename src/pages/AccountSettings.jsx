import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../firebase";

function getStoredAvatarKey(uid) {
  return `stayvista-profile-photo-${uid}`;
}

const settingsSections = [
  { key: "personal-information", label: "Personal information" },
  { key: "login-security", label: "Login & security" },
  { key: "notifications", label: "Notifications" },
  { key: "payments", label: "Payments" }
];

function AccountSettings() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("personal-information");
  const [securityTab, setSecurityTab] = useState("login");
  const [paymentsTab, setPaymentsTab] = useState("payments");
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState({
    fullName: "",
    displayName: "",
    email: "",
    photoURL: "",
    role: "Guest",
    phone: "",
    location: "Tagaytay traveler"
  });

  useEffect(() => {
    if (activeSection === "login-security") {
      setSecurityTab("login");
    }
    if (activeSection === "payments") {
      setPaymentsTab("payments");
    }
    let isMounted = true;

    const loadProfile = async () => {
      const user = auth.currentUser;
      if (!user) {
        navigate("/login");
        return;
      }

      let documentProfile = {};

      try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (snapshot.exists()) {
          documentProfile = snapshot.data();
        }
      } catch (error) {
        documentProfile = {};
      }

      if (!isMounted) return;

      const savedPhoto = localStorage.getItem(getStoredAvatarKey(user.uid));

      setProfile({
        fullName: documentProfile.fullName ?? "",
        displayName: user.displayName ?? "",
        email: user.email ?? "",
        photoURL: savedPhoto || user.photoURL || "",
        role: documentProfile.role ?? "Guest",
        phone: documentProfile.phone ?? "",
        location: documentProfile.location ?? "Tagaytay traveler"
      });
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const profileName = profile.fullName || profile.displayName || "Maria Ellaine";
  const profileInitial = profileName.trim().charAt(0).toUpperCase() || "M";

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  const isHost = profile.role?.toLowerCase() === "host";

  const profileMenu = (
    <>
      <button type="button" className="menu-item menu-item-icon" onClick={() => { navigate("/account-settings"); setMenuOpen(false); }}>
        <i className="fa-solid fa-gear" aria-hidden="true" />
        <span>Account settings</span>
      </button>
      <button type="button" className="menu-item menu-item-icon">
        <i className="fa-solid fa-language" aria-hidden="true" />
        <span>Languages & currency</span>
      </button>
      <button type="button" className="menu-item menu-item-icon">
        <i className="fa-solid fa-book-open" aria-hidden="true" />
        <span>Hosting resources</span>
      </button>
      <button type="button" className="menu-item menu-item-icon">
        <i className="fa-solid fa-circle-question" aria-hidden="true" />
        <span>Get help</span>
      </button>
      {isHost && (
        <button type="button" className="menu-item menu-item-icon" onClick={() => { navigate("/host/cohosts"); setMenuOpen(false); }}>
          <i className="fa-solid fa-users" aria-hidden="true" />
          <span>Find a co-host</span>
        </button>
      )}
      <div className="menu-divider" />
      <button type="button" className="menu-item" onClick={handleLogout}>Log out</button>
    </>
  );

  const renderSectionContent = () => {
    switch (activeSection) {
      case "login-security":
        return (
          <div className="security-section-card">
            <div className="security-section-header">
              <h3>Login</h3>
            </div>
            <div className="profile-settings-list">
              <div className="profile-setting-row">
                <div>
                  <strong>Passkeys</strong>
                  <span>Use your fingerprint, face, or PIN.</span>
                </div>
                <button type="button">Add</button>
              </div>
              <div className="profile-setting-row">
                <div>
                  <strong>Password</strong>
                  <span>Not created</span>
                </div>
                <button type="button">Create</button>
              </div>
            </div>

            <div className="security-section-header security-section-subheader">
              <h3>Social accounts</h3>
            </div>
            <div className="profile-settings-list">
              <div className="profile-setting-row">
                <div>
                  <strong>Google</strong>
                  <span>Connected</span>
                </div>
                <button type="button">Disconnect</button>
              </div>
            </div>

            <div className="security-section-header security-section-subheader">
              <h3>Account</h3>
            </div>
            <div className="profile-settings-list profile-settings-list-no-gap">
              <div className="profile-setting-row">
                <div>
                  <strong>Account deactivation</strong>
                  <span>This action cannot be undone</span>
                </div>
                <button type="button">Deactivate</button>
              </div>
            </div>
          </div>
        );
      case "privacy":
        return (
          <div className="profile-settings-list">
            <div className="profile-setting-row">
              <div>
                <strong>Profile visibility</strong>
                <span>Only guests with a booking can see your profile</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Search visibility</strong>
                <span>Your listing is visible to everyone</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Ad preferences</strong>
                <span>Personalized ads turned on</span>
              </div>
              <button type="button">Manage</button>
            </div>
          </div>
        );
      case "notifications":
        return (
          <div className="profile-settings-list">
            <div className="profile-setting-row">
              <div>
                <strong>Email notifications</strong>
                <span>On for account updates</span>
              </div>
              <button type="button">Manage</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>SMS alerts</strong>
                <span>Off</span>
              </div>
              <button type="button">Turn on</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Marketing emails</strong>
                <span>Off</span>
              </div>
              <button type="button">Change</button>
            </div>
          </div>
        );
      case "payments":
        return (
          <>
            <div className="profile-settings-tabs">
              <button
                type="button"
                className={paymentsTab === "payments" ? "active" : ""}
                onClick={() => setPaymentsTab("payments")}
              >
                Payments
              </button>
              <button
                type="button"
                className={paymentsTab === "payouts" ? "active" : ""}
                onClick={() => setPaymentsTab("payouts")}
              >
                Payouts
              </button>
            </div>
            <div className="profile-settings-list">
              {paymentsTab === "payments" ? (
                <>
                  <div className="profile-setting-row profile-payment-row">
                    <div>
                      <strong>Your payments</strong>
                      <span>Keep track of all your payments and refunds.</span>
                    </div>
                    <button type="button">Manage payments</button>
                  </div>
                  <div className="profile-setting-row profile-payment-row">
                    <div>
                      <strong>Payment methods</strong>
                      <span>Add a payment method using our secure payment system.</span>
                    </div>
                    <button type="button">Add payment method</button>
                  </div>
                  <div className="profile-setting-row profile-payment-row">
                    <div>
                      <strong>Gift credit</strong>
                      <span>Add gift cards to your account.</span>
                    </div>
                    <button type="button">Add gift card</button>
                  </div>
                  <div className="profile-setting-row profile-payment-row">
                    <div>
                      <strong>Coupons</strong>
                      <span>Your coupons and credits.</span>
                    </div>
                    <button type="button">Add coupon</button>
                  </div>
                </>
              ) : (
                <div className="profile-payouts-card" style={{ padding: 22, borderRadius: 18, background: '#f6faf3' }}>
                  <h3>How you’ll get paid</h3>
                  <p style={{ color: '#4f6d4b', marginTop: 8 }}>
                    Add at least one payout method so we know where to send your money.
                  </p>
                  <div style={{ marginTop: 18 }}>
                    <button type="button" className="profile-action-button">Set up payouts</button>
                  </div>
                </div>
              )}
            </div>
          </>
        );
      default:
        return (
          <div className="profile-settings-list">
            <div className="profile-setting-row">
              <div>
                <strong>Legal name</strong>
                <span>{profileName}</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Preferred first name</strong>
                <span>{profile.displayName || "Not provided"}</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Email address</strong>
                <span>{profile.email || "No email added"}</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Phone numbers</strong>
                <span>{profile.phone || "Add a phone number"}</span>
              </div>
              <button type="button">Add</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Identity verification</strong>
                <span>Not started</span>
              </div>
              <button type="button">Start</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Residential address</strong>
                <span>{profile.location || "Not provided"}</span>
              </div>
              <button type="button">Edit</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Mailing address</strong>
                <span>Not provided</span>
              </div>
              <button type="button">Add</button>
            </div>
            <div className="profile-setting-row">
              <div>
                <strong>Emergency contact</strong>
                <span>Not provided</span>
              </div>
              <button type="button">Add</button>
            </div>
          </div>
        );
    }
  };

  return (
    <main className="user-profile-shell">
      <header className="profile-page-topbar">
        <button type="button" className="profile-brand profile-brand-button" onClick={() => navigate("/guest")}> 
          <img src="/stayvista_logo.png" alt="StayVista Tagaytay" className="profile-logo" />
          StayVista Tagaytay
        </button>

        <div className="profile-navbar-actions">
          <button type="button" className="profile-chip-button" aria-label={profileName} onClick={() => navigate("/profile") }>
            {profile.photoURL ? (
              <img src={profile.photoURL} alt={profileName} className="profile-chip-image" />
            ) : (
              <span className="profile-chip-letter">{profileInitial}</span>
            )}
          </button>
          <div className="menu-shell">
            <button
              type="button"
              className="icon-circle-button"
              aria-label={isHost ? "Open host menu" : "Open menu"}
              title={isHost ? "Open host menu" : "Open menu"}
              onClick={() => setMenuOpen((value) => !value)}
            >
              <span className="navbar-menu-icon" aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className={`guest-menu-dropdown profile-menu-dropdown${isHost ? " guest-menu-dropdown-fixed" : ""}`}>
                {profileMenu}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="user-profile-layout">
        <aside className="profile-sidebar">
          <h1>Account Settings</h1>
          {settingsSections.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`profile-sidebar-item${activeSection === item.key ? " active" : ""}`}
              onClick={() => setActiveSection(item.key)}
            >
              <span>{item.label.charAt(0)}</span>
              {item.label}
            </button>
          ))}
        </aside>

        <section className="profile-content-panel">
          <div className="profile-content-heading">
            <div>
              <h2>{settingsSections.find((item) => item.key === activeSection)?.label || "Account settings"}</h2>
            </div>
          </div>

          <article className="profile-settings-card">
            {renderSectionContent()}
          </article>
        </section>
      </div>
    </main>
  );
}

export default AccountSettings;
