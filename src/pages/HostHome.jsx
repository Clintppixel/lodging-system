import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { signOut } from "firebase/auth";
import { collection, query, where, getDocs, addDoc, serverTimestamp, getDoc, doc } from "firebase/firestore";
import { auth, db } from "../firebase";
import Navbar from "../components/Navbar";
import { loadBookings } from "../utils/bookingStorage";

const hostMetrics = [
  { title: "Active Listings", value: "12", description: "Homes, experiences, services visible now." },
  { title: "Drafts", value: "5", description: "Saved hosting drafts waiting to publish." },
  { title: "Upcoming Bookings", value: "8", description: "Reserved stays and experiences this week." },
  { title: "Pending Payouts", value: "₱18,450", description: "Expected earnings arriving soon." }
];

const hostFeatures = [
  { title: "Account registration", description: "Allow users to register via email or SMS and manage host login details." },
  { title: "Hosting categories", description: "Manage hosting types: Home, Experience, Service." },
  { title: "Draft management", description: "Save listings as drafts and publish when ready." },
  { title: "Host listing editor", description: "Add images, location, description, pricing, discounts, and promos." },
  { title: "Messages & calendar", description: "View guest messages, listing activity, and booking calendar." },
  { title: "Dashboard overview", description: "See today, upcoming stays, and performance at a glance." },
  { title: "Payments", description: "Connect payment methods and track payouts." },
  { title: "Account settings", description: "Manage profile, bookings, coupons, and host preferences." },
  { title: "Points & rewards", description: "Reward loyal hosts with incentives and special benefits." }
];

function HostHome() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profilePhotoURL, setProfilePhotoURL] = useState("");
  const [profileInitial, setProfileInitial] = useState("H");
  const [navTab, setNavTab] = useState(location.state?.initialNavTab || "today");
  const [cardTab, setCardTab] = useState("today");
  const [hasListings, setHasListings] = useState(false);
  const [listings, setListings] = useState([]);
  const [hostMessages, setHostMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [bookingRecords, setBookingRecords] = useState([]);
  const [messageFilter, setMessageFilter] = useState('all'); // 'all' | 'unread'
  const [replyMode, setReplyMode] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySuccess, setReplySuccess] = useState('');
  const [publishSuccessMessage, setPublishSuccessMessage] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [creatingListing, setCreatingListing] = useState(false);

  const handleLogout = async () => {
    await signOut(auth);
  };

  // Clear reply success message after timeout
  useEffect(() => {
    if (!replySuccess) return;
    // Don't auto-clear, wait for the handleSendReply logic to handle it
    // This is just a safety net if there's an error
  }, [replySuccess]);

  const openSameTab = (path) => {
    window.location.href = path;
  };

  const handleCreateListingWithType = async (type) => {
    const user = auth.currentUser;
    if (!user) {
      alert("You must be logged in to create a listing.");
      setShowTypeModal(false);
      return;
    }

    if (type === "Home" || type === "Experience") {
      setShowTypeModal(false);
      navigate('/host/create-listing', { state: { selectedType: type } });
      return;
    }

    setCreatingListing(true);
    try {
      const newListingRef = await addDoc(collection(db, "listings"), {
        hostId: user.uid,
        status: "draft",
        selectedType: type,
        createdAt: serverTimestamp(),
        listingTitle: "",
        description: "",
        photoUrls: [],
        coverPhotoUrl: "",
        basePrice: 0,
        guests: 1,
        bedrooms: 1,
        beds: 1,
        bathrooms: 1,
        amenities: [],
        addressDetails: {
          street: "",
          city: "",
          province: "",
          zip: "",
          barangay: "",
          building: "",
          unit: ""
        },
      });
      setShowTypeModal(false);
      navigate(`/host/editor/${newListingRef.id}`);
    } catch (error) {
      console.error("Error creating listing:", error);
      alert("Failed to create listing. Please try again.");
      setCreatingListing(false);
    }
  };

  useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      const loadProfile = async () => {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          const userData = userDoc.exists() ? userDoc.data() : {};
          const photoURL = userData.photoURL || user.photoURL || "";
          setProfilePhotoURL(photoURL);
        } catch (error) {
          console.warn("Failed to load profile photo:", error);
          setProfilePhotoURL(user.photoURL || "");
        }
      };

      loadProfile();
      const initial = user.displayName?.trim().charAt(0) || user.email?.trim().charAt(0) || "H";
      setProfileInitial(initial.toUpperCase());
      setEmailVerified(user.emailVerified);

      const refreshVerification = async () => {
        try {
          await user.reload();
          setEmailVerified(user.emailVerified);
        } catch (err) {
          console.warn("Unable to refresh email verification status:", err);
        }
      };
      refreshVerification();

      if (location.state?.publishedSuccess) {
        setPublishSuccessMessage("Your listing was published successfully.");
      }

      const fetchListings = async () => {
        try {
          const q = query(collection(db, "listings"), where("hostId", "==", user.uid));
          const querySnapshot = await getDocs(q);
          const fetchedListings = [];
          querySnapshot.forEach((doc) => {
            fetchedListings.push({ id: doc.id, ...doc.data() });
          });
          
          // Sort to show newest first if we want
          fetchedListings.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
          
          setListings(fetchedListings);
          setHasListings(fetchedListings.length > 0);
        } catch (error) {
          console.error("Error fetching listings:", error);
        }
      };

      const loadMessagesForHost = () => {
        const storedMessages = JSON.parse(localStorage.getItem("stayvista-host-messages") || "[]");
        const currentHostIdentifier = (user.displayName || user.email || "").toLowerCase();
        const matchesHost = (hostName = "") => {
          const hostNameLower = hostName.toLowerCase();
          return hostNameLower === currentHostIdentifier
            || hostNameLower.includes(currentHostIdentifier)
            || currentHostIdentifier.includes(hostNameLower);
        };
        const filteredMessages = storedMessages
          .filter((item) => matchesHost(item.hostName))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setHostMessages(filteredMessages);
      };

      loadMessagesForHost();
      setBookingRecords(loadBookings());

      const handleStorage = (ev) => {
        if (ev.key === 'stayvista-host-messages') loadMessagesForHost();
        if (ev.key === 'stayvista_bookings') setBookingRecords(loadBookings());
      };
      window.addEventListener('storage', handleStorage);

      fetchListings();

      return () => {
        window.removeEventListener('storage', handleStorage);
      };
    }
  }, []);

  const emptyMessage = cardTab === "today"
    ? "You don't have any reservations"
    : "You don't have any upcoming reservations";

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const today = new Date();
  const [calendarMonth, setCalendarMonth] = useState(today.getMonth());
  const [calendarYear, setCalendarYear] = useState(today.getFullYear());

  const calendarWeekdays = ["S", "M", "T", "W", "T", "F", "S"];

  const getCalendarCells = (year, month) => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDay; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }

    while (cells.length < 42) {
      cells.push(null);
    }

    return cells;
  };

  const calendarCells = getCalendarCells(calendarYear, calendarMonth);

  const confirmedBookings = bookingRecords.filter((booking) => booking.status === "CONFIRMED");
  const todayIso = new Date().toISOString().split("T")[0];
  const todayBookings = confirmedBookings.filter((booking) => booking.checkInDate === todayIso);
  const upcomingBookings = confirmedBookings.filter((booking) => !booking.checkInDate || booking.checkInDate > todayIso);
  const displayedBookings = cardTab === "today" ? todayBookings : upcomingBookings;
  const hasBookingCards = displayedBookings.length > 0;

  const handlePrevMonth = () => {
    setCalendarMonth((currentMonth) => {
      if (currentMonth === 0) {
        setCalendarYear((year) => year - 1);
        return 11;
      }
      return currentMonth - 1;
    });
  };

  const handleNextMonth = () => {
    setCalendarMonth((currentMonth) => {
      if (currentMonth === 11) {
        setCalendarYear((year) => year + 1);
        return 0;
      }
      return currentMonth + 1;
    });
  };

  const unreadCount = hostMessages.filter((m) => !m.read).length;
  const messagesToShow = messageFilter === 'unread' ? hostMessages.filter((m) => !m.read) : hostMessages;

  const markMessageAsRead = (id) => {
    const stored = JSON.parse(localStorage.getItem('stayvista-host-messages') || '[]');
    const updated = stored.map((m) => (m.id === id ? { ...m, read: true } : m));
    localStorage.setItem('stayvista-host-messages', JSON.stringify(updated));
    // refresh local view
    setHostMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read: true } : m)));
  };

  const handleOpenMessage = (message) => {
    if (!message.read) markMessageAsRead(message.id);
    setSelectedMessage(message.read ? message : { ...message, read: true });
    setReplyMode(false);
    setReplySuccess('');
    setReplyText('');
  };

  const handleCloseMessage = () => {
    setSelectedMessage(null);
    setReplyMode(false);
    setReplySuccess('');
    setReplyText('');
  };

  const saveGuestReply = (message, body) => {
    // Validate host is logged in
    if (!auth.currentUser || !auth.currentUser.uid || !auth.currentUser.email) {
      console.error('Cannot send reply: Host not properly authenticated', { currentUser: auth.currentUser });
      setReplySuccess('Error: You must be logged in to send a reply. Please refresh and try again.');
      return false;
    }

    // Validate that we have the recipient's info (need at least email OR id)
    if (!message.senderId || !message.senderEmail) {
      console.error('Cannot send reply: Guest info incomplete', { 
        senderId: message.senderId, 
        senderEmail: message.senderEmail 
      });
      setReplySuccess('Error: Could not identify the guest. Please try reopening the message.');
      return false;
    }

    const storedReplies = JSON.parse(localStorage.getItem('stayvista-user-messages') || '[]');
    
    const newReply = {
      id: `reply-${Date.now()}`,
      threadId: message.id,
      listingTitle: message.listingTitle,
      senderName: auth.currentUser.displayName || auth.currentUser.email || 'Host',
      senderEmail: auth.currentUser.email,
      senderId: auth.currentUser.uid,
      recipientName: message.senderName || 'Guest',
      recipientEmail: message.senderEmail,
      recipientId: message.senderId,
      body: body.trim(),
      createdAt: new Date().toISOString(),
      read: false,
      isReply: true,
      originalMessageId: message.id
    };

    storedReplies.push(newReply);
    localStorage.setItem('stayvista-user-messages', JSON.stringify(storedReplies));
    
    console.log('Reply saved to guest messages:', {
      recipientId: newReply.recipientId,
      recipientEmail: newReply.recipientEmail,
      senderName: newReply.senderName,
      isReply: true
    });
    
    // Also add to host messages so host can see their reply
    const hostMessages = JSON.parse(localStorage.getItem('stayvista-host-messages') || '[]');
    const hostReplyRecord = {
      ...newReply,
      hostName: auth.currentUser.displayName || auth.currentUser.email || 'Host'
    };
    hostMessages.push(hostReplyRecord);
    localStorage.setItem('stayvista-host-messages', JSON.stringify(hostMessages));
    
    console.log('Reply also saved to host messages for tracking');
    
    return true;
  };

  const handleComposeReply = () => {
    if (!selectedMessage) return;
    setReplyMode(true);
    setReplyText(`Hi ${selectedMessage.senderName || 'Guest'},\n`);
    setReplySuccess('');
  };

  const handleSendReply = () => {
    if (!selectedMessage || !replyText.trim()) return;

    const success = saveGuestReply(selectedMessage, replyText);
    if (success) {
      setReplySuccess(`Your reply was sent to ${selectedMessage.senderName || 'the guest'}.`);
      setReplyMode(false);
      setReplyText('');
      
      // Auto-close success message after 3 seconds
      const timeoutId = setTimeout(() => {
        setReplySuccess('');
        handleCloseMessage();
      }, 3000);
      
      return () => clearTimeout(timeoutId);
    } else {
      setReplySuccess('Error sending reply. Please try again.');
    }
  };

  return (
    <main className="host-shell host-home-simple">
      <Navbar
        profilePhotoURL={profilePhotoURL}
        profileInitial={profileInitial}
        onMenuToggle={() => setMenuOpen((value) => !value)}
        menuOpen={menuOpen}
        isHost
      />

      {menuOpen && (
        <div className="guest-menu-dropdown guest-menu-dropdown-fixed">
          <button type="button" className="menu-item menu-item-icon" onClick={() => openSameTab("/account-settings")}> 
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
          <button type="button" className="menu-item menu-item-icon" onClick={() => openSameTab("/host/cohosts")}> 
            <i className="fa-solid fa-users" aria-hidden="true" />
            <span>Find a co-host</span>
          </button>
          <button type="button" className="menu-item menu-item-icon" onClick={() => openSameTab("/host/create-listing")}> 
            <i className="fa-solid fa-square-plus" aria-hidden="true" />
            <span>Create a new listing</span>
          </button>
          <button type="button" className="menu-item menu-item-icon"> 
            <i className="fa-solid fa-user-plus" aria-hidden="true" />
            <span>Refer a host</span>
          </button>

          <div className="menu-divider" />

          <button type="button" className="menu-item menu-item-icon" onClick={handleLogout}> 
            <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      )}

      <div style={{ width: '100%', padding: '0 24px', marginTop: 32, marginBottom: 10, display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
        <button type="button" className="action-button" onClick={() => navigate('/host/bookings')}>
          View booking approvals
        </button>
      </div>

      <section className="host-home-center">
        <div style={{ display: 'flex', justifyContent: 'center', padding: '0 24px 16px', marginBottom: 12 }}>
          <div className="host-home-navrow">
          {['Today', 'Calendar', 'Listings', 'Messages'].map((label) => {
            const isActive = label.toLowerCase() === navTab;
            return (
              <button
                key={label}
                type="button"
                className={isActive ? 'host-home-nav-button host-home-nav-active' : 'host-home-nav-button'}
                onClick={() => setNavTab(label.toLowerCase())}
                style={{ position: 'relative' }}
              >
                {label}
                {label === 'Messages' && unreadCount > 0 && (
                  <span style={{ display: 'inline-block', width: 10, height: 10, background: '#e11d48', borderRadius: '50%', position: 'absolute', top: 6, right: 8 }} />
                )}
              </button>
            );
          })}
          </div>
        </div>

        {navTab === 'messages' ? (
          <div className="host-messages-panel">
            <div className="host-messages-header">
              <h1>Messages</h1>
              <div className="host-message-filters">
                <button
                  type="button"
                  className={messageFilter === 'all' ? 'host-message-filter-button host-message-filter-active' : 'host-message-filter-button'}
                  onClick={() => setMessageFilter('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={messageFilter === 'unread' ? 'host-message-filter-button host-message-filter-active' : 'host-message-filter-button'}
                  onClick={() => setMessageFilter('unread')}
                  style={{ position: 'relative' }}
                >
                  Unread
                  {unreadCount > 0 && (
                    <span style={{ display: 'inline-block', width: 10, height: 10, background: '#e11d48', borderRadius: '50%', position: 'absolute', top: -4, right: -10 }} />
                  )}
                </button>
              </div>
            </div>

            {hostMessages.length === 0 ? (
              <div className="host-message-empty-card">
                <img
                  src="https://static.thenounproject.com/png/3020844-200.png"
                  alt="Empty messages icon"
                  className="host-home-icon"
                />
                <h2>You don't have any messages</h2>
                <p>When you receive a new message, it will appear here.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '20px' }}>
                {messagesToShow.map((message) => (
                  <div
                    key={message.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenMessage(message)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleOpenMessage(message); }}
                    style={{
                      background: message.read ? '#ffffff' : '#f0fff4',
                      borderRadius: '20px',
                      padding: '24px',
                      boxShadow: '0 12px 30px rgba(0,0,0,0.08)',
                      border: '1px solid #e5e8df',
                      cursor: 'pointer',
                      borderLeft: message.read ? '1px solid #e5e8df' : '6px solid #16a34a'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <h2 style={{ margin: 0, fontSize: '20px', color: '#151515' }}>{message.listingTitle || 'New message'}</h2>
                        <p style={{ margin: '8px 0 0', color: '#5f6f63' }}>
                          From <strong>{message.senderName}</strong>
                        </p>
                      </div>
                      <time style={{ color: '#8f9a92', fontSize: '14px' }}>
                        {new Intl.DateTimeFormat('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        }).format(new Date(message.createdAt))}
                      </time>
                    </div>
                    <p style={{ marginTop: '20px', color: message.read ? '#2f382f' : '#166534', lineHeight: 1.75 }}>{message.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : navTab === 'calendar' ? (
          <div className="host-calendar-panel">
            <div className="host-calendar-header">
              <button type="button" className="host-calendar-nav" onClick={handlePrevMonth}>‹</button>
              <h1>{monthNames[calendarMonth]} {calendarYear}</h1>
              <button type="button" className="host-calendar-nav" onClick={handleNextMonth}>›</button>
            </div>

            <div className="host-calendar-grid host-calendar-weekdays">
              {calendarWeekdays.map((day) => (
                <div key={day} className="host-calendar-weekday">
                  {day}
                </div>
              ))}
            </div>

            <div className="host-calendar-grid host-calendar-days">
              {calendarCells.map((date, index) => (
                <div
                  key={index}
                  className={date ? 'host-calendar-date' : 'host-calendar-date host-calendar-date-empty'}
                >
                  {date || ''}
                </div>
              ))}
            </div>

            <button
              type="button"
              className="host-calendar-action"
              onClick={() => navigate('/host/create-listing')}
            >
              Get Started
            </button>
          </div>
        ) : navTab === 'listings' ? (
          <div className="host-listings-panel">
            {!hasListings ? (
              <div className="host-listings-empty">
                <div className="host-listings-header">
                  <h1>Your listings</h1>
                  <button 
                    className="host-listings-add-button"
                    onClick={() => setShowTypeModal(true)}
                    type="button"
                    disabled={creatingListing}
                  >
                    ➕
                  </button>
                </div>

                <div className="host-listings-empty-content">
                  <div className="host-listings-icons">
                    <div className="host-listing-icon home-icon">🏠</div>
                    <div className="host-listing-icon balloon-icon">🎈</div>
                    <div className="host-listing-icon bell-icon">🔔</div>
                  </div>

                  <p className="host-listings-empty-text">
                    Create a listing with StayVista Tagaytay Setup and start getting booked.
                  </p>

                  <button 
                    className="host-create-listing-button"
                    onClick={() => navigate('/host/create-listing')}
                    type="button"
                  >
                    Create listing
                  </button>
                </div>
              </div>
            ) : (
              <div className="host-listings-content">
                <div className="host-listings-header">
                  <h1>Your listings</h1>
                  <button 
                    className="host-listings-add-button"
                    onClick={() => setShowTypeModal(true)}
                    type="button"
                    disabled={creatingListing}
                  >
                    ➕
                  </button>
                </div>
                {publishSuccessMessage && (
                  <div className="host-publish-success-banner">
                    {publishSuccessMessage}
                  </div>
                )}
                <div className="draft-card-grid">
                  {listings.map((listing) => (
                    <div
                      key={listing.id}
                      className="draft-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/host/listing-editor/${listing.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          navigate(`/host/listing-editor/${listing.id}`);
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      <div className="draft-card-image-wrapper">
                        {(listing.status === 'draft' || listing.status === 'published' || listing.published) && (
                          <div className="draft-card-badge">
                            {(listing.status === 'published' || listing.published)
                              ? "Published"
                              : (emailVerified ? "Ready to publish" : "Finish your listing")}
                          </div>
                        )}
                        <img 
                          src={listing.coverPhotoUrl || listing.photoUrls?.[0] || "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?q=80&w=2070&auto=format&fit=crop"} 
                          alt="Listing cover" 
                          className="draft-card-image"
                        />
                      </div>
                      <div className="draft-card-info">
                        <h3>{listing.listingTitle || "Untitled listing"}</h3>
                        <p>{listing.selectedType || "Property"} • {listing.addressDetails?.city || "No location"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="host-home-card" style={{ width: '100%', alignItems: 'stretch' }}>
            <div className="host-card-toggle">
              {['today', 'upcoming'].map((label) => (
                <button
                  key={label}
                  type="button"
                  className={label === cardTab ? 'host-card-toggle-button host-card-toggle-active' : 'host-card-toggle-button'}
                  onClick={() => setCardTab(label)}
                >
                  {label === 'today' ? 'Today' : 'Upcoming'}
                </button>
              ))}
            </div>

            {hasBookingCards ? (
              <div style={{ display: 'grid', gap: 18, width: '100%' }}>
                {displayedBookings.map((booking) => (
                  <div key={booking.id} style={{ background: '#f8faf2', borderRadius: 24, padding: 24, boxShadow: '0 20px 50px rgba(15, 23, 42, .06)', border: '1px solid #e5e8df' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#1f2f21' }}>{booking.listingTitle || 'Reservation'}</div>
                        <div style={{ marginTop: 6, color: '#4b5563' }}>{booking.checkInDate || '—'} → {booking.checkOutDate || '—'}</div>
                      </div>
                      <span style={{ background: '#def7ec', color: '#047857', borderRadius: 999, padding: '8px 14px', fontWeight: 700, fontSize: 13 }}>
                        {booking.status}
                      </span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 24 }}>
                      <div>
                        <div style={{ color: '#6b7769', fontSize: 14 }}>Guest</div>
                        <div style={{ fontWeight: 700, color: '#1f2f21' }}>{booking.guestName || 'Guest'}</div>
                        <div style={{ marginTop: 4, color: '#4b5563' }}>{booking.guestEmail || 'No email'} </div>
                        <div style={{ marginTop: 4, color: '#4b5563' }}>{booking.phoneNumber || 'No phone'}</div>
                      </div>
                      <div>
                        <div style={{ color: '#6b7769', fontSize: 14 }}>Booking info</div>
                        <div style={{ display: 'grid', gap: 8, marginTop: 8, color: '#1f2f21' }}>
                          <span><strong>Amount:</strong> PHP {Number(booking.amount || 0).toLocaleString()}</span>
                          <span><strong>Booking ID:</strong> {booking.bookingId || booking.id}</span>
                          <span><strong>Payment:</strong> {booking.paymentStatus || 'Completed'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                <img
                  src="https://static.thenounproject.com/png/3020844-200.png"
                  alt="Empty reservations icon"
                  className="host-home-icon"
                />
                <h2>{emptyMessage}</h2>
                <p>To get booked, you'll need to complete and publish your listing.</p>
                <button type="button" className="auth-button">Complete your listing</button>
              </div>
            )}
          </div>
        )}
      </section>

      {selectedMessage && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120 }}>
          <div style={{ width: '92%', maxWidth: 820, background: '#fff', borderRadius: 16, padding: 24 }}>
            <button type="button" onClick={handleCloseMessage} style={{ border: 'none', background: 'transparent', color: '#1f2f21', cursor: 'pointer', marginBottom: 12 }}>← Back</button>
            <h2 style={{ marginTop: 0 }}>{selectedMessage.listingTitle || 'Message'}</h2>
            <p style={{ color: '#5f6f63', marginTop: 6 }}>From <strong>{selectedMessage.senderName}</strong> • {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(selectedMessage.createdAt))}</p>
            <div style={{ marginTop: 18, padding: 18, borderRadius: 12, background: '#f8faf5', color: '#1f4729', lineHeight: 1.8 }}>{selectedMessage.body}</div>
            <div style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleComposeReply}
                style={{
                  padding: '12px 18px',
                  borderRadius: 14,
                  border: 'none',
                  background: '#1f4729',
                  color: '#fff',
                  fontSize: 16,
                  cursor: 'pointer'
                }}
              >
                Reply
              </button> 
            </div>

            {replyMode && (
              <div style={{ marginTop: 20 }}>
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={6}
                  placeholder={`Hi ${selectedMessage.senderName || 'Guest'},\n`}
                  style={{
                    width: '100%',
                    minHeight: 160,
                    padding: 16,
                    borderRadius: 16,
                    border: '1px solid #d1d5db',
                    fontSize: 16,
                    resize: 'vertical'
                  }}
                />
                <button
                  type="button"
                  onClick={handleSendReply}
                  disabled={!replyText.trim()}
                  style={{
                    marginTop: 16,
                    padding: '14px 24px',
                    borderRadius: 14,
                    border: 'none',
                    background: replyText.trim() ? '#1f4729' : '#cfd9cf',
                    color: '#fff',
                    fontSize: 16,
                    cursor: replyText.trim() ? 'pointer' : 'not-allowed'
                  }}
                >
                  Send reply
                </button>
                {replySuccess && (
                  <div style={{ marginTop: 14, padding: '14px 18px', borderRadius: 16, background: '#e6f4ea', color: '#1f4721', border: '1px solid #c6e3c4' }}>
                    {replySuccess}
                  </div>
                )}
              </div>
            )}
            {replySuccess && !replyMode && (
              <div style={{ marginTop: 20, padding: '14px 18px', borderRadius: 16, background: '#e6f4ea', color: '#1f4721', border: '1px solid #c6e3c4' }}>
                {replySuccess}
              </div>
            )}
          </div>
        </div>
      )}

      {showTypeModal && (
        <div className="listing-type-backdrop">
          <div className="listing-type-modal">
            <h2>What are you listing?</h2>
            <p className="listing-type-description-text">Choose a listing category to get started.</p>
            <div className="listing-type-grid">
              <button
                type="button"
                className="listing-type-option"
                onClick={() => handleCreateListingWithType('Home')}
                disabled={creatingListing}
              >
                <span className="listing-type-icon">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                    <path d="M3 11.5L12 3l9 8.5V20a1 1 0 0 1-1 1h-5v-5H9v5H4a1 1 0 0 1-1-1v-8.5z" />
                  </svg>
                </span>
                <span className="listing-type-content">
                  <span className="listing-type-title">Home</span>
                  <span className="listing-type-subtitle">An entire house, apartment, or room</span>
                </span>
              </button>

              <button
                type="button"
                className="listing-type-option"
                onClick={() => handleCreateListingWithType('Experience')}
                disabled={creatingListing}
              >
                <span className="listing-type-icon">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1.5 6.5l4 1.5-1.5 4-4-1.5 1.5-4z" />
                  </svg>
                </span>
                <span className="listing-type-content">
                  <span className="listing-type-title">Experience</span>
                  <span className="listing-type-subtitle">Activities, tours, or unique experiences</span>
                </span>
              </button>

              <button
                type="button"
                className="listing-type-option"
                onClick={() => handleCreateListingWithType('Service')}
                disabled={creatingListing}
              >
                <span className="listing-type-icon">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                    <path d="M4 7h16v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7zm2 0V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1h-2V6H8v1H6zm2 5h8v2H8v-2z" />
                  </svg>
                </span>
                <span className="listing-type-content">
                  <span className="listing-type-title">Service</span>
                  <span className="listing-type-subtitle">Professional services or consultations</span>
                </span>
              </button>
            </div>
            <div className="listing-type-footer">
              <button
                type="button"
                className="listing-type-cancel"
                onClick={() => setShowTypeModal(false)}
                disabled={creatingListing}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default HostHome;

