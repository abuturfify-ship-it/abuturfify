/**
 * Turfify Store & State Management (Pre-Supabase Local Engine)
 * Mirrors the exact Supabase Schema:
 * - profiles (auth & user roles: 'owner' | 'player')
 * - turfs (registered facilities)
 * - slots (time slots per turf per date)
 * - bookings (player reservations)
 */

const TURFIFY_SUPABASE_CONFIG = {
  URL: 'https://pnfosytckyicbuhxecji.supabase.co',
  ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuZm9zeXRja3lpY2J1aHhlY2ppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyODk5MDUsImV4cCI6MjExMzg2NTkwNX0.QwxdbEbLJC9kIDH-t2Jtg2sqU5XVtyTK8C7pG-h2AFc'
};

const TURFIFY_STORAGE_KEYS = {
  CURRENT_USER: 'turfify_current_user',
  USERS: 'turfify_users',
  TURFS: 'turfify_turfs',
  BOOKINGS: 'turfify_bookings',
  SLOTS: 'turfify_slots',
  REVIEWS: 'turfify_reviews'
};

// Initial Seed Data
// No default turfs — only real registered turfs appear on the live site
const DEFAULT_TURFS = [];

const DEFAULT_BOOKINGS = [];

const DEFAULT_USERS = {
  owner: {
    id: 'owner-1',
    role: 'owner',
    name: 'Suresh Kumar',
    email: 'suresh@arenasports.com',
    password: 'owner123',
    phone: '+91 98860 11223',
    business_name: 'Arena Sports Facilities Pvt Ltd',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
  },
  player: {
    id: 'player-1',
    role: 'player',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.com',
    password: 'player123',
    phone: '+91 98765 43210',
    favorite_sport: 'Football',
    matches_played: 0,
    loyalty_pts: 0,
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80'
  }
};

const DEFAULT_USERS_LIST = [
  {
    id: 'owner-1',
    role: 'owner',
    name: 'Suresh Kumar',
    email: 'suresh@arenasports.com',
    password: 'owner123',
    phone: '+91 98860 11223',
    business_name: 'Arena Sports Facilities Pvt Ltd',
    created_at: '2026-08-15T10:00:00Z',
    status: 'Active'
  },
  {
    id: 'owner-2',
    role: 'owner',
    name: 'Vikramaditya Roy',
    email: 'vikram@gameonturf.com',
    password: 'owner123',
    phone: '+91 98450 67890',
    business_name: 'GameOn Sports LLP',
    created_at: '2026-08-20T11:30:00Z',
    status: 'Active'
  },
  {
    id: 'player-1',
    role: 'player',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.com',
    password: 'player123',
    phone: '+91 98765 43210',
    favorite_sport: 'Football',
    matches_played: 0,
    loyalty_pts: 0,
    created_at: '2026-08-25T14:20:00Z',
    status: 'Active'
  },
  {
    id: 'player-9',
    role: 'player',
    name: 'Vikram Mehta',
    email: 'vikram.m@example.com',
    phone: '+91 94455 12345',
    created_at: '2026-09-01T09:15:00Z',
    status: 'Active'
  }
];

window.TurfifyStore = {
  init() {
    // One-time migration when switching Supabase projects: purge stale localStorage from previous DB
    try {
      const savedUrl = localStorage.getItem('turfify_supabase_project_url');
      if (savedUrl !== TURFIFY_SUPABASE_CONFIG.URL) {
        [
          TURFIFY_STORAGE_KEYS.TURFS,
          TURFIFY_STORAGE_KEYS.BOOKINGS,
          TURFIFY_STORAGE_KEYS.USERS,
          TURFIFY_STORAGE_KEYS.REVIEWS,
          TURFIFY_STORAGE_KEYS.CURRENT_USER,
          'turfify_deleted_turfs',
          'turfify_deleted_users',
          'turfify_deleted_reviews',
          'turfify_cancelled_booking_ids'
        ].forEach(k => localStorage.removeItem(k));
        try { sessionStorage.removeItem('turfify_last_cloud_sync_ts'); } catch (e) {}
        localStorage.setItem('turfify_supabase_project_url', TURFIFY_SUPABASE_CONFIG.URL);
      }
    } catch (e) {}

    // One-time migration: purge legacy fake default turfs & bookings from localStorage cache
    const FAKE_IDS = ['turf-1', 'turf-2', 'turf-3'];
    try {
      const cached = JSON.parse(localStorage.getItem(TURFIFY_STORAGE_KEYS.TURFS));
      if (Array.isArray(cached) && cached.some(t => FAKE_IDS.includes(t.id))) {
        const cleaned = cached.filter(t => !FAKE_IDS.includes(t.id));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(cleaned));
      }
      const cachedBks = JSON.parse(localStorage.getItem(TURFIFY_STORAGE_KEYS.BOOKINGS));
      if (Array.isArray(cachedBks)) {
        const cleanedBks = cachedBks.filter(b => !FAKE_IDS.includes(b.turf_id) && !['bk-101', 'bk-102', 'bk-103', 'bk-104'].includes(b.id));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(cleanedBks));
      }
    } catch (e) {}

    if (!localStorage.getItem(TURFIFY_STORAGE_KEYS.TURFS)) {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify([]));
    }
    if (!localStorage.getItem(TURFIFY_STORAGE_KEYS.BOOKINGS)) {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify([]));
    }
    if (!localStorage.getItem(TURFIFY_STORAGE_KEYS.USERS)) {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.USERS, JSON.stringify(DEFAULT_USERS_LIST));
    }
    if (!localStorage.getItem(TURFIFY_STORAGE_KEYS.REVIEWS)) {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify([]));
    }

    // Immediately trigger server sync across windows
    this.syncWithServer().catch(() => {});
  },


  async syncWithServer(force = false) {
    if (!force && this._syncInFlight) {
      return this._syncInFlight;
    }
    const runSync = async () => {
    try {
      // Avoid redundant full-table downloads across rapid page navigations & polls (90s cache window)
      try {
        const lastSync = parseInt(sessionStorage.getItem('turfify_last_cloud_sync_ts') || '0', 10);
        if (!force && lastSync && (Date.now() - lastSync) < 90000) {
          return false;
        }
      } catch (e) {}

      let serverData = { turfs: [], bookings: [], reviews: [] };
      let cloudTurfsConnected = false;
      let cloudBookingsConnected = false;
      let cloudReviewsConnected = false;

      // 1. Primary Cloud Sync: Query Supabase REST API directly
      try {
        const sbHeaders = {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
        };
        const isAdminPage = typeof window !== 'undefined' && /admin/i.test(window.location.pathname || '');
        const turfSelectCols = isAdminPage
          ? '*'
          : 'id,owner_id,owner_name,owner_email,owner_phone,name,sport,category,location,city,price_per_hour,rating,reviews_count,dimensions,surface,environment,image,images,amenities,operating_slots,peak_price,weekend_premium,registration_cert_number,registration_authority,verification_status';

        let [tRes, bRes, rRes] = await Promise.all([
          fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?select=${turfSelectCols}`, { headers: sbHeaders }),
          fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?select=*`, { headers: sbHeaders }),
          fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews?select=*&order=created_at.desc`, { headers: sbHeaders }).catch(() => ({ ok: false }))
        ]);
        if (!tRes.ok && turfSelectCols !== '*') {
          const safeCols = 'id,owner_id,owner_name,owner_email,owner_phone,name,sport,category,location,city,price_per_hour,rating,reviews_count,dimensions,surface,environment,image,images,amenities,operating_slots';
          tRes = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?select=${safeCols}`, { headers: sbHeaders });
        }
        if (tRes.ok) {
          const tJson = await tRes.json();
          if (Array.isArray(tJson)) {
            serverData.turfs = tJson;
            cloudTurfsConnected = true;
          }
        }
        if (bRes.ok) {
          const bJson = await bRes.json();
          if (Array.isArray(bJson)) {
            serverData.bookings = bJson;
            cloudBookingsConnected = true;
          }
        }
        if (rRes && rRes.ok) {
          const rJson = await rRes.json();
          if (Array.isArray(rJson)) {
            serverData.reviews = rJson;
            cloudReviewsConnected = true;
          }
        }
        if (cloudTurfsConnected || cloudBookingsConnected) {
          try { sessionStorage.setItem('turfify_last_cloud_sync_ts', String(Date.now())); } catch (e) {}
        }
      } catch (err) {
        console.warn('Supabase cloud fetch note:', err);
      }

      // 2. Secondary fallback to local API ONLY if cloud connection completely failed
      if (!cloudTurfsConnected && !cloudBookingsConnected) {
        try {
          let res = await fetch('/api/data');
          if (!res.ok) res = await fetch('/turfify_database.json');
          if (res.ok) {
            const fallbackData = await res.json();
            serverData = { ...serverData, ...fallbackData };
          }
        } catch (e) {}
      }

      if (cloudTurfsConnected || cloudBookingsConnected || cloudReviewsConnected || serverData.turfs.length > 0 || serverData.bookings.length > 0 || (Array.isArray(serverData.reviews) && serverData.reviews.length > 0)) {
        let changed = false;

        // 1. MERGE TURFS: Keep all locally created/updated turfs, add any missing server turfs
        if (Array.isArray(serverData.turfs)) {
          const localTurfs = this.getTurfs();
          let deletedTurfs = [];
          try {
            deletedTurfs = JSON.parse(localStorage.getItem('turfify_deleted_turfs') || '[]');
          } catch (e) {}

          if (Array.isArray(serverData.deleted_turfs)) {
            serverData.deleted_turfs.forEach(dt => {
              const str = String(dt);
              if (!deletedTurfs.includes(str)) deletedTurfs.push(str);
            });
            localStorage.setItem('turfify_deleted_turfs', JSON.stringify(deletedTurfs));
          }

          // Purge any deleted turfs from local list
          let mergedTurfs = localTurfs.filter(lt => !deletedTurfs.includes(String(lt.id)));
          if (mergedTurfs.length !== localTurfs.length) {
            changed = true;
          }

          serverData.turfs.forEach(st => {
            if (deletedTurfs.includes(String(st.id))) return;
            if (st.category && !st.description) {
              st.description = st.category;
            }
            const idx = mergedTurfs.findIndex(lt => String(lt.id) === String(st.id));
            if (idx === -1) {
              mergedTurfs.push(st);
              changed = true;
            } else {
              const updated = { ...mergedTurfs[idx], ...st };
              if (Array.isArray(st.amenities) && st.amenities.some(a => typeof a === 'string' && a.startsWith('__COURTS__:'))) {
                delete updated.courts_list;
              }
              if (Array.isArray(st.amenities) && st.amenities.some(a => typeof a === 'string' && a.startsWith('__PEAK_SLOTS__:'))) {
                delete updated.peak_slots;
              }
              if (JSON.stringify(mergedTurfs[idx]) !== JSON.stringify(updated)) {
                mergedTurfs[idx] = updated;
                changed = true;
              }
            }
          });

          if (localTurfs.length === 0 || changed) {
            localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(mergedTurfs));
          }

          // Bi-directional sync: Push any local-only turfs (e.g. created offline or on Desktop 1) up to Supabase Cloud
          const serverTurfIds = new Set(serverData.turfs.map(st => String(st.id)));
          const localOnlyTurfs = localTurfs.filter(lt => !serverTurfIds.has(String(lt.id)) && !deletedTurfs.includes(String(lt.id)));
          if (localOnlyTurfs.length > 0) {
            localOnlyTurfs.forEach(lt => {
              const payload = {
                id: String(lt.id),
                owner_id: String(lt.owner_id || ''),
                owner_name: String(lt.owner_name || ''),
                owner_email: String(lt.owner_email || ''),
                owner_phone: String(lt.owner_phone || ''),
                name: String(lt.name || 'Untitled Turf'),
                sport: String(lt.sport || 'Football'),
                category: String(lt.category || ''),
                location: String(lt.location || ''),
                city: String(lt.city || 'Chennai'),
                price_per_hour: parseInt(lt.price_per_hour || 1200, 10),
                rating: parseFloat(lt.rating || 5.0),
                reviews_count: parseInt(lt.reviews_count || 1, 10),
                dimensions: String(lt.dimensions || ''),
                surface: String(lt.surface || ''),
                environment: String(lt.environment || 'outdoor'),
                image: String(lt.image || ''),
                images: Array.isArray(lt.images) && lt.images.length > 0 ? lt.images : [lt.image].filter(Boolean),
                amenities: (() => {
                  const base = Array.isArray(lt.amenities)
                    ? lt.amenities.filter(a => typeof a === 'string' && !a.startsWith('__COURTS__:') && !a.startsWith('__PEAK_SLOTS__:'))
                    : [];
                  if (Array.isArray(lt.courts_list) && lt.courts_list.length > 0) {
                    base.push('__COURTS__:' + JSON.stringify(lt.courts_list));
                  }
                  if (Array.isArray(lt.peak_slots) && lt.peak_slots.length > 0) {
                    base.push('__PEAK_SLOTS__:' + JSON.stringify(lt.peak_slots));
                  }
                  return base;
                })(),
                operating_slots: Array.isArray(lt.operating_slots) ? lt.operating_slots : [],
                peak_price: (lt.peak_price || lt.peak_rate) ? parseInt(lt.peak_price || lt.peak_rate, 10) : null,
                registration_cert_number: String(lt.registration_cert_number || ''),
                registration_authority: String(lt.registration_authority || ''),
                verification_status: String(lt.verification_status || 'Pending')
              };
              fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs`, {
                method: 'POST',
                headers: {
                  'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
                  'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
                  'Content-Type': 'application/json',
                  'Prefer': 'resolution=merge-duplicates'
                },
                body: JSON.stringify(payload)
              }).catch(() => {});
            });
          }
        }

        // 2. MERGE BOOKINGS: Supabase Cloud is the single source of truth across all devices
        if (cloudBookingsConnected || (Array.isArray(serverData.bookings) && serverData.bookings.length > 0)) {
          let deletedBookingsList = [];
          try {
            deletedBookingsList = JSON.parse(localStorage.getItem('turfify_deleted_bookings') || '[]');
          } catch (e) {}

          let cancelledList = [];
          try {
            cancelledList = JSON.parse(localStorage.getItem('turfify_cancelled_bookings') || '[]');
          } catch (e) {}

          // Cloud bookings, excluding any locally deleted in the immediate session
          const finalBookings = (serverData.bookings || []).filter(sb => !deletedBookingsList.includes(String(sb.id)));

          finalBookings.forEach(b => {
            if (cancelledList.includes(String(b.id))) {
              b.status = 'Cancelled';
            }
          });

          const localBookings = this.getBookings();
          if (JSON.stringify(localBookings) !== JSON.stringify(finalBookings)) {
            localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(finalBookings));
            changed = true;
          }
        }

        // 3. MERGE USERS: Keep all locally registered users, add any missing server users
        if (Array.isArray(serverData.users) && serverData.users.length > 0) {
          let deletedUsers = [];
          try {
            deletedUsers = JSON.parse(localStorage.getItem('turfify_deleted_users') || '[]');
          } catch (e) {}
          const isDel = (id, email) => {
            if (!id && !email) return false;
            return deletedUsers.some(d => (id && d.toLowerCase() === id.toLowerCase()) || (email && d.toLowerCase() === email.toLowerCase()));
          };

          const cleanServerUsers = serverData.users.filter(su => !isDel(su.id, su.email));
          const localUsers = this.getUsers().filter(lu => !isDel(lu.id, lu.email));
          const mergedUsers = [...localUsers];

          cleanServerUsers.forEach(su => {
            const exists = mergedUsers.some(lu => 
              (su.id && lu.id && su.id === lu.id) || 
              (su.email && lu.email && su.email.toLowerCase() === lu.email.toLowerCase())
            );
            if (!exists) {
              mergedUsers.push(su);
              changed = true;
            }
          });

          if (localUsers.length === 0 || changed) {
            localStorage.setItem(TURFIFY_STORAGE_KEYS.USERS, JSON.stringify(mergedUsers));
          }
        }

        // 4. MERGE REVIEWS: Supabase Cloud is the single source of truth across all devices
        if (cloudReviewsConnected || (Array.isArray(serverData.reviews) && serverData.reviews.length > 0)) {
          let deletedReviews = [];
          try {
            deletedReviews = JSON.parse(localStorage.getItem('turfify_deleted_reviews') || '[]');
          } catch (e) {}

          const cleanServerReviews = (serverData.reviews || []).filter(sr => !deletedReviews.includes(String(sr.id)));
          const localReviews = this.getReviews();
          const mergedReviews = [...cleanServerReviews];

          // Preserve any local-only reviews not yet pushed
          localReviews.forEach(lr => {
            if (deletedReviews.includes(String(lr.id))) return;
            if (!mergedReviews.some(mr => String(mr.id) === String(lr.id))) {
              mergedReviews.unshift(lr);
            }
          });

          if (JSON.stringify(localReviews) !== JSON.stringify(mergedReviews)) {
            localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(mergedReviews));
            changed = true;
            try {
              window.dispatchEvent(new CustomEvent('turfify:reviews_updated', { detail: { reviews: mergedReviews } }));
            } catch (e) {}
          }
        }

        // If local had new data that server missed, push back to server
        if (changed) {
          fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              turfs: this.getTurfs(),
              bookings: this.getBookings(),
              users: this.getUsers()
            })
          }).catch(() => {});

          try {
            window.dispatchEvent(new CustomEvent('turfify:data_synced', {
              detail: {
                turfs: this.getTurfs(),
                bookings: this.getBookings(),
                users: this.getUsers()
              }
            }));
          } catch (e) {}
        }

        return changed;
      }
    } catch (e) {
      // Offline fallback
    }
    return false;
    };
    this._syncInFlight = runSync().finally(() => {
      this._syncInFlight = null;
    });
    return this._syncInFlight;
  },

  getCurrentUser() {
    try {
      const u = localStorage.getItem(TURFIFY_STORAGE_KEYS.CURRENT_USER);
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(userObj) {
    localStorage.setItem(TURFIFY_STORAGE_KEYS.CURRENT_USER, JSON.stringify(userObj));
    try {
      window.dispatchEvent(new CustomEvent('turfify:user_changed', { detail: userObj }));
    } catch (e) {}
  },

  getUsers() {
    try {
      const u = localStorage.getItem(TURFIFY_STORAGE_KEYS.USERS);
      return u ? JSON.parse(u) : DEFAULT_USERS_LIST;
    } catch {
      return DEFAULT_USERS_LIST;
    }
  },

  addUser(user) {
    const users = this.getUsers();
    const id = user.id || ('usr-' + Date.now());
    const existingIndex = users.findIndex(u =>
      (u.id && u.id === id) ||
      (u.email && user.email && u.email.toLowerCase() === user.email.toLowerCase())
    );

    const isOwner = (user.role || '').toLowerCase() === 'owner' || (user.role || '').toLowerCase() === 'turf owner';

    const userRecord = {
      id,
      name: user.name || user.full_name || (isOwner ? 'Turf Owner' : 'Player'),
      email: user.email || '—',
      phone: user.phone || '—',
      role: isOwner ? 'owner' : 'player',
      business_name: user.business_name || '',
      created_at: user.created_at || new Date().toISOString(),
      status: user.status || 'Active',
      ...user
    };

    if (existingIndex >= 0) {
      users[existingIndex] = { ...users[existingIndex], ...userRecord };
    } else {
      users.unshift(userRecord);
    }
    localStorage.setItem(TURFIFY_STORAGE_KEYS.USERS, JSON.stringify(users));

    // Async push to server
    fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userRecord)
    }).catch(() => {});

    try {
      window.dispatchEvent(new CustomEvent('turfify:users_updated', { detail: userRecord }));
    } catch (e) {}

    return userRecord;
  },

  async deleteUser(userId) {
    if (!userId) return;
    let users = this.getUsers();
    const target = users.find(u => (u.id && u.id.toLowerCase() === userId.toLowerCase()) || (u.email && u.email.toLowerCase() === userId.toLowerCase()));
    const cur = this.getCurrentUser();
    const email = target?.email || (cur && (cur.id === userId || cur.email === userId) ? cur.email : (userId.includes('@') ? userId : ''));
    const uid = target?.id || (cur && (cur.id === userId || cur.email === userId) ? cur.id : '');

    // 1. Blacklist user so sync/synthesis never brings them back
    try {
      const deleted = JSON.parse(localStorage.getItem('turfify_deleted_users') || '[]');
      if (!deleted.some(d => d.toLowerCase() === userId.toLowerCase())) deleted.push(userId);
      if (email && !deleted.some(d => d.toLowerCase() === email.toLowerCase())) deleted.push(email);
      localStorage.setItem('turfify_deleted_users', JSON.stringify(deleted));
    } catch (e) {}

    // 2. Remove from local store
    users = users.filter(u =>
      (u.id && u.id.toLowerCase() !== userId.toLowerCase()) &&
      (!email || !u.email || u.email.toLowerCase() !== email.toLowerCase())
    );
    localStorage.setItem(TURFIFY_STORAGE_KEYS.USERS, JSON.stringify(users));

    // 3. Remove user's old bookings locally & in Supabase so re-registering with the same email starts clean
    try {
      const bks = this.getBookings().filter(b =>
        !(uid && b.player_id === uid) &&
        !(email && b.player_email && b.player_email.toLowerCase() === email.toLowerCase())
      );
      localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(bks));
    } catch (e) {}

    const sbHeaders = {
      'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
      'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
    };
    try {
      if (uid) {
        await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: sbHeaders }).catch(() => {});
        await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?player_id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: sbHeaders }).catch(() => {});
      }
      if (email) {
        await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/profiles?email=ilike.${encodeURIComponent(email)}`, { method: 'DELETE', headers: sbHeaders }).catch(() => {});
        await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?player_email=ilike.${encodeURIComponent(email)}`, { method: 'DELETE', headers: sbHeaders }).catch(() => {});
      }
    } catch (e) {}

    // 4. Delete from backend server
    fetch(`/api/user?id=${encodeURIComponent(userId)}`, { method: 'DELETE' }).catch(() => {});

    try {
      window.dispatchEvent(new CustomEvent('turfify:users_updated', { detail: { id: userId, deleted: true } }));
      window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { users } }));
    } catch (e) {}
  },

  switchRole(role) {
    const cur = this.getCurrentUser();
    if (!cur) return;
    cur.role = role;
    this.setCurrentUser(cur);
  },

  getTurfs() {
    try {
      const list = JSON.parse(localStorage.getItem(TURFIFY_STORAGE_KEYS.TURFS)) || [];
      return list.map(t => {
        const rawAmenities = Array.isArray(t.amenities) ? t.amenities : [];
        let parsedCourts = Array.isArray(t.courts_list) && t.courts_list.length > 0 ? t.courts_list : null;
        let parsedPeakSlots = Array.isArray(t.peak_slots) ? t.peak_slots : null;
        const cleanAmenities = [];
        rawAmenities.forEach(a => {
          if (typeof a === 'string' && a.startsWith('__COURTS__:')) {
            if (!parsedCourts) {
              try {
                const arr = JSON.parse(a.slice('__COURTS__:'.length));
                if (Array.isArray(arr) && arr.length > 0) parsedCourts = arr;
              } catch (e) {}
            }
          } else if (typeof a === 'string' && a.startsWith('__PEAK_SLOTS__:')) {
            if (!parsedPeakSlots) {
              try {
                const arr = JSON.parse(a.slice('__PEAK_SLOTS__:'.length));
                if (Array.isArray(arr)) parsedPeakSlots = arr;
              } catch (e) {}
            }
          } else {
            cleanAmenities.push(a);
          }
        });

        const fmt = t.dimensions || t.capacity || t.format || '11v11';
        const env = t.environment || t.env || 'Outdoor';
        let fallbackCrts = parseInt(t.courts_count || t.courts, 10) || 0;
        if (!fallbackCrts && typeof fmt === 'string') {
          const m = fmt.match(/^(\d+)\s*Courts?/i);
          if (m) fallbackCrts = parseInt(m[1], 10);
        }
        const crts = parsedCourts ? parsedCourts.length : (fallbackCrts || 1);
        const surf = t.surface || t.surface_type || 'Artificial Turf';
        return {
          ...t,
          amenities: cleanAmenities,
          courts_list: parsedCourts || undefined,
          peak_slots: parsedPeakSlots || undefined,
          dimensions: fmt,
          capacity: fmt,
          format: fmt,
          environment: env,
          env: env,
          courts_count: crts,
          courts: crts,
          surface: surf,
          surface_type: surf
        };
      });
    } catch {
      return [];
    }
  },

  getOwnerTurfs(ownerId) {
    const cur = this.getCurrentUser();
    const turfs = this.getTurfs();
    const targetId = ownerId || cur?.id;
    const targetEmail = cur?.email ? cur.email.toLowerCase().trim() : null;
    const targetPhone = cur?.phone ? cur.phone.replace(/[^0-9]/g, '') : null;

    if (!targetId && !targetEmail && (!targetPhone || targetPhone.length < 7)) return [];

    const isGenericId = !targetId || targetId === 'owner-1' || targetId === 'guest';

    return turfs.filter(t => {
      // 1. Direct owner_id match (ignore generic placeholder IDs)
      if (!isGenericId && t.owner_id && String(t.owner_id) === String(targetId)) return true;
      // 2. Email match across devices & sessions
      if (targetEmail && t.owner_email && t.owner_email.toLowerCase().trim() === targetEmail) return true;
      // 3. Phone match (ONLY when BOTH phones have at least 7 digits — prevents endsWith("") === true bug)
      if (targetPhone && targetPhone.length >= 7 && t.owner_phone) {
        const cleanTurfPhone = t.owner_phone.replace(/[^0-9]/g, '');
        if (cleanTurfPhone.length >= 7 && cleanTurfPhone.slice(-10) === targetPhone.slice(-10)) return true;
      }
      return false;
    });
  },

  async addTurf(newTurf) {
    const turfs = this.getTurfs();
    const cur = this.getCurrentUser();
    const rawImages = Array.isArray(newTurf.images) && newTurf.images.length > 0
      ? newTurf.images
      : (newTurf.image ? [newTurf.image] : ['images/turf-arena.jpg']);
    const primaryImg = rawImages[0] || newTurf.image || 'images/turf-arena.jpg';

    const turf = {
      id: newTurf.id || ('turf-' + Date.now()),
      owner_id: cur?.id || newTurf.owner_id || 'owner-1',
      owner_name: cur?.name || newTurf.owner_name || 'Turf Owner',
      owner_email: cur?.email || newTurf.owner_email || '',
      owner_phone: cur?.phone || newTurf.owner_phone || '',
      rating: 5.0,
      reviews_count: 1,
      available_today: 16,
      total_slots_day: 16,
      verification_status: newTurf.verification_status || 'Pending',
      image: primaryImg,
      images: rawImages,
      ...newTurf,
      verification_status: newTurf.verification_status || 'Pending',
      image: primaryImg,
      images: rawImages
    };

    const existingIdx = turfs.findIndex(t => t.id === turf.id);
    if (existingIdx >= 0) {
      turfs[existingIdx] = { ...turfs[existingIdx], ...turf };
    } else {
      turfs.unshift(turf);
    }
    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(turfs));
    } catch (quotaErr) {
      // If localStorage 5MB quota is full (e.g. Base64 photos/certs), keep only lightweight fields in localStorage
      try {
        const slimTurfs = turfs.map((t, i) => ({
          ...t,
          registration_cert_file: i === 0 ? '' : undefined,
          images: Array.isArray(t.images) ? t.images.slice(0, 1) : [],
          courts_list: Array.isArray(t.courts_list) ? t.courts_list.map(c => ({ ...c, images: [] })) : undefined
        }));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(slimTurfs));
      } catch (e2) {
        console.warn('localStorage turf cache full, continuing with cloud save:', e2);
      }
    }

    // 1. Push to Supabase Cloud with guaranteed completion
    const sbTurfPayload = {
      id: String(turf.id),
      owner_id: String(turf.owner_id || ''),
      owner_name: String(turf.owner_name || ''),
      owner_email: String(turf.owner_email || ''),
      owner_phone: String(turf.owner_phone || ''),
      name: String(turf.name || 'Untitled Turf'),
      sport: String(turf.sport || 'Football'),
      category: String(turf.description || turf.category || ''),
      location: String(turf.location || ''),
      city: String(turf.city || 'Chennai'),
      price_per_hour: parseInt(turf.price_per_hour || 1200, 10),
      rating: parseFloat(turf.rating || 5.0),
      reviews_count: parseInt(turf.reviews_count || 1, 10),
      dimensions: String(turf.dimensions || '11v11'),
      surface: String(turf.surface || turf.surface_type || 'Artificial Turf'),
      environment: String(turf.environment || 'Outdoor'),
      image: String(primaryImg),
      images: rawImages,
      amenities: (() => {
        const base = Array.isArray(turf.amenities)
          ? turf.amenities.filter(a => typeof a === 'string' && !a.startsWith('__COURTS__:') && !a.startsWith('__PEAK_SLOTS__:'))
          : [];
        if (Array.isArray(turf.courts_list) && turf.courts_list.length > 0) {
          base.push('__COURTS__:' + JSON.stringify(turf.courts_list));
        }
        if (Array.isArray(turf.peak_slots) && turf.peak_slots.length > 0) {
          base.push('__PEAK_SLOTS__:' + JSON.stringify(turf.peak_slots));
        }
        return base;
      })(),
      operating_slots: Array.isArray(turf.operating_slots) ? turf.operating_slots : [],
      peak_price: (turf.peak_price || turf.peak_rate) ? parseInt(turf.peak_price || turf.peak_rate, 10) : null,
      weekend_premium: (turf.weekend_premium !== undefined && turf.weekend_premium !== null) ? parseInt(turf.weekend_premium, 10) : 0,
      registration_cert_number: String(turf.registration_cert_number || ''),
      registration_authority: String(turf.registration_authority || ''),
      registration_cert_file: String(turf.registration_cert_file || ''),
      verification_status: String(turf.verification_status || 'Pending')
    };

    try {
      const sbRes = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs`, {
        method: 'POST',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify(sbTurfPayload)
      });
      if (!sbRes.ok) {
        // Fallback: keep verification_status, cert metadata, and peak_price; only drop oversized cert file if needed
        const { registration_cert_file, ...retryPayload } = sbTurfPayload;
        const retryRes = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs`, {
          method: 'POST',
          headers: {
            'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
            'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify(retryPayload)
        });
        if (retryRes.ok && registration_cert_file) {
          // Try patching registration_cert_file separately so it doesn't compete with turf photos in one POST
          await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?id=eq.${encodeURIComponent(String(turf.id))}`, {
            method: 'PATCH',
            headers: {
              'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
              'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ registration_cert_file })
          }).catch(() => {});
        } else if (!retryRes.ok) {
          const { registration_cert_number, registration_authority, peak_price, weekend_premium, ...minimalPayload } = retryPayload;
          await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs`, {
            method: 'POST',
            headers: {
              'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
              'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
              'Content-Type': 'application/json',
              'Prefer': 'resolution=merge-duplicates'
            },
            body: JSON.stringify(minimalPayload)
          });
        }
      }
    } catch (sbErr) {
      console.warn('Supabase addTurf error:', sbErr);
    }

    // 2. Legacy server fallback
    fetch('/api/turf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(turf)
    }).catch(() => {});

    try {
      window.dispatchEvent(new CustomEvent('turfify:turf_added', { detail: turf }));
      window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { turfs: this.getTurfs() } }));
    } catch (e) {}

    return turf;
  },

  async updateTurfVerification(turfId, status, rejectionReason = '') {
    if (!turfId || !status) return false;
    const turfs = this.getTurfs();
    const idx = turfs.findIndex(t => String(t.id) === String(turfId));
    if (idx >= 0) {
      turfs[idx].verification_status = status;
      if (rejectionReason) turfs[idx].rejection_reason = rejectionReason;
      try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(turfs));
    } catch (quotaErr) {
      // If localStorage 5MB quota is full (e.g. Base64 photos/certs), keep only lightweight fields in localStorage
      try {
        const slimTurfs = turfs.map((t, i) => ({
          ...t,
          registration_cert_file: i === 0 ? '' : undefined,
          images: Array.isArray(t.images) ? t.images.slice(0, 1) : [],
          courts_list: Array.isArray(t.courts_list) ? t.courts_list.map(c => ({ ...c, images: [] })) : undefined
        }));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(slimTurfs));
      } catch (e2) {
        console.warn('localStorage turf cache full, continuing with cloud save:', e2);
      }
    }
    }
    try {
      const payload = { verification_status: status };
      if (rejectionReason) payload.rejection_reason = rejectionReason;
      const res = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?id=eq.${encodeURIComponent(String(turfId))}`, {
        method: 'PATCH',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      try {
        window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { turfs } }));
      } catch (e) {}
      return res.ok;
    } catch (e) {
      return false;
    }
  },

  async deleteTurf(turfId) {
    if (!turfId) return;
    const strId = String(turfId);

    // 1. Blacklist turf so sync never restores it
    try {
      const deleted = JSON.parse(localStorage.getItem('turfify_deleted_turfs') || '[]');
      if (!deleted.includes(strId)) {
        deleted.push(strId);
        localStorage.setItem('turfify_deleted_turfs', JSON.stringify(deleted));
      }
    } catch (e) {}

    // 2. Remove from local store
    let turfs = this.getTurfs();
    turfs = turfs.filter(t => String(t.id) !== strId);
    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(turfs));
    } catch (quotaErr) {
      // If localStorage 5MB quota is full (e.g. Base64 photos/certs), keep only lightweight fields in localStorage
      try {
        const slimTurfs = turfs.map((t, i) => ({
          ...t,
          registration_cert_file: i === 0 ? '' : undefined,
          images: Array.isArray(t.images) ? t.images.slice(0, 1) : [],
          courts_list: Array.isArray(t.courts_list) ? t.courts_list.map(c => ({ ...c, images: [] })) : undefined
        }));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(slimTurfs));
      } catch (e2) {
        console.warn('localStorage turf cache full, continuing with cloud save:', e2);
      }
    }

    // 3. Delete from Supabase Cloud
    try {
      fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?id=eq.${encodeURIComponent(strId)}`, {
        method: 'DELETE',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
        }
      }).catch(() => {});
    } catch (e) {}

    // 4. Delete from backend server
    try {
      await fetch(`/api/turf?id=${encodeURIComponent(strId)}`, { method: 'DELETE' });
    } catch (e) {}

    // 4. Notify open tabs
    try {
      window.dispatchEvent(new CustomEvent('turfify:turf_deleted', { detail: { id: strId } }));
      window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { turfs } }));
    } catch (e) {}
    return true;
  },

  getBookings() {
    try {
      const bks = JSON.parse(localStorage.getItem(TURFIFY_STORAGE_KEYS.BOOKINGS)) || DEFAULT_BOOKINGS;
      let deletedList = [];
      try {
        deletedList = JSON.parse(localStorage.getItem('turfify_deleted_bookings') || '[]');
      } catch (e) {}
      if (Array.isArray(deletedList) && deletedList.length > 0) {
        return bks.filter(b => !deletedList.includes(String(b.id)));
      }
      return bks;
    } catch {
      return DEFAULT_BOOKINGS;
    }
  },

  getPlayerBookings(playerId = 'player-1') {
    const cur = this.getCurrentUser();
    const bks = this.getBookings();
    const targetId = playerId || cur?.id;
    const targetEmail = cur?.email ? cur.email.toLowerCase().trim() : null;
    const targetPhone = cur?.phone ? cur.phone.replace(/[^0-9]/g, '') : null;
    const isGenericId = !targetId || targetId === 'player-1' || targetId === 'guest';

    if (!cur?.is_authenticated && !targetEmail && (!targetPhone || targetPhone.length < 7) && isGenericId) {
      return [];
    }

    return bks.filter(b => {
      // Never show owner counter walk-ins as a player's own online booking
      if (String(b.status || '').toLowerCase() === 'walk-in' || String(b.player_id || '').startsWith('walkin-')) {
        return false;
      }
      // 1. Direct player_id match (ignore generic placeholder IDs)
      if (!isGenericId && b.player_id && String(b.player_id) === String(targetId)) return true;
      // 2. Email match across devices & sessions
      if (targetEmail && b.player_email && b.player_email.toLowerCase().trim() === targetEmail) return true;
      // 3. Phone match (ONLY when BOTH phones have at least 7 digits — prevents endsWith("") === true bug)
      if (targetPhone && targetPhone.length >= 7 && b.player_phone) {
        const cleanPhone = b.player_phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length >= 7 && cleanPhone.slice(-10) === targetPhone.slice(-10)) return true;
      }
      return false;
    });
  },

  getPlayerRewardPoints(playerId) {
    const bks = this.getPlayerBookings(playerId);
    const active = (bks || []).filter(b => String(b.status || '').toLowerCase() !== 'cancelled');
    const earned = active.length * 50; // 50 points per match
    const redeemed = active.reduce((sum, b) => {
      if (b.redeemed_points) return sum + (parseInt(b.redeemed_points, 10) || 0);
      const m = String(b.payment_status || '').match(/Redeemed\s+(\d+)\s*pts/i);
      return sum + (m ? parseInt(m[1], 10) : 0);
    }, 0);
    const available = Math.max(0, earned - redeemed);
    const redeemableBlocks = Math.floor(available / 50); // 50 pts = ₹5
    return {
      earned,
      redeemed,
      available,
      discountRs: redeemableBlocks * 5,
      redeemablePts: redeemableBlocks * 50
    };
  },

  getOwnerBookings(ownerId) {
    const cur = this.getCurrentUser();
    const effectiveOwnerId = ownerId || cur?.id;
    const ownerEmail = (cur?.email || '').toLowerCase().trim();
    const ownerPhone = (cur?.phone || '').replace(/[^0-9]/g, '');
    const isGenericId = !effectiveOwnerId || effectiveOwnerId === 'owner-1' || effectiveOwnerId === 'guest';

    const ownerTurfs = this.getOwnerTurfs(effectiveOwnerId);
    const ownerTurfIds = ownerTurfs.map(t => String(t.id));
    const ownerTurfNames = ownerTurfs.map(t => (t.name || '').toLowerCase().trim()).filter(Boolean);
    const bks = this.getBookings();

    return bks.filter(b => {
      // 1. Direct turf ID match for this owner's turfs
      if (b.turf_id && ownerTurfIds.includes(String(b.turf_id))) return true;
      // 2. Direct turf name match for this owner's turfs
      if (b.turf_name && ownerTurfNames.includes(b.turf_name.toLowerCase().trim())) return true;
      // 3. Direct owner_id match on booking (ignore generic placeholder IDs)
      if (!isGenericId && b.owner_id && String(b.owner_id) === String(effectiveOwnerId)) return true;
      // 4. Direct owner_email match on booking
      if (ownerEmail && b.owner_email && b.owner_email.toLowerCase().trim() === ownerEmail) return true;
      // 5. Direct owner_phone match on booking (require >= 7 digits on both sides)
      if (ownerPhone && ownerPhone.length >= 7 && b.owner_phone) {
        const cleanBPhone = b.owner_phone.replace(/[^0-9]/g, '');
        if (cleanBPhone.length >= 7 && cleanBPhone.slice(-10) === ownerPhone.slice(-10)) return true;
      }
      return false;
    });
  },

  createBooking(bookingData) {
    const bks = this.getBookings();
    const cur = this.getCurrentUser();

    // Prevent duplicate non-cancelled booking for the exact same turf + court + date + time slot
    const targetTurfId = String(bookingData.turf_id || '');
    const targetDate = String(bookingData.date || '').slice(0, 10);
    const targetField = String(bookingData.field_name || '').trim();
    const newSlots = Array.isArray(bookingData.time_slots) && bookingData.time_slots.length > 0
      ? bookingData.time_slots.map(s => String(s).trim())
      : String(bookingData.time_slot || '').split(',').map(s => s.trim()).filter(Boolean);

    const duplicate = bks.find(b => {
      if (String(b.status || '').toLowerCase() === 'cancelled') return false;
      if (targetTurfId && String(b.turf_id || '') !== targetTurfId) return false;
      if (targetDate && String(b.date || '').slice(0, 10) !== targetDate) return false;
      if (targetField && b.field_name && String(b.field_name).trim() !== targetField) return false;
      const existingSlots = Array.isArray(b.time_slots) && b.time_slots.length > 0
        ? b.time_slots.map(s => String(s).trim())
        : String(b.time_slot || '').split(',').map(s => s.trim()).filter(Boolean);
      return newSlots.some(ns => existingSlots.includes(ns));
    });
    if (duplicate) {
      return duplicate;
    }

    // Look up turf to attach owner information directly onto the booking
    const turfs = this.getTurfs();
    const turf = turfs.find(t => 
      (bookingData.turf_id && String(t.id) === String(bookingData.turf_id)) || 
      (bookingData.turf_name && t.name && t.name.toLowerCase().trim() === bookingData.turf_name.toLowerCase().trim())
    );

    const newBooking = {
      id: 'bk-' + Math.floor(100 + Math.random() * 900),
      turf_id: bookingData.turf_id || turf?.id || 'turf-1',
      turf_name: bookingData.turf_name || turf?.name || 'Turf Arena',
      sport: bookingData.sport || turf?.sport || 'Football',
      player_id: bookingData.player_id || cur?.id || ('player-' + Date.now()),
      player_name: bookingData.player_name || cur?.name || 'Guest Player',
      player_email: bookingData.player_email || cur?.email || '',
      player_phone: bookingData.player_phone || cur?.phone || '',
      status: bookingData.status || 'Confirmed',
      payment_status: bookingData.payment_status || 'Paid Online',
      booking_time: new Date().toLocaleString(),
      ...bookingData,
      // Ensure owner attributes are reliably populated from turf
      owner_id: turf?.owner_id || bookingData.owner_id || '',
      owner_name: turf?.owner_name || bookingData.owner_name || '',
      owner_email: turf?.owner_email || bookingData.owner_email || '',
      owner_phone: turf?.owner_phone || bookingData.owner_phone || ''
    };
    bks.unshift(newBooking);
    localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(bks));

    // Also update current player match stats (50 reward points per match)
    if (cur && (!cur.role || cur.role === 'player')) {
      const slotsCount = Array.isArray(bookingData.time_slots) ? bookingData.time_slots.length : 1;
      const redeemedNow = parseInt(bookingData.redeemed_points || 0, 10) || 0;
      cur.matches_played = (cur.matches_played || 0) + 1;
      cur.loyalty_pts = Math.max(0, (cur.loyalty_pts || 0) + (50 * slotsCount) - redeemedNow);
      this.setCurrentUser(cur);
      this.addUser(cur);
    }

    // Push to Supabase Cloud (cross-device sync)
    const sbBookingPayload = {
      id: String(newBooking.id),
      turf_id: String(newBooking.turf_id || ''),
      turf_name: String(newBooking.turf_name || ''),
      sport: String(newBooking.sport || ''),
      player_id: String(newBooking.player_id || ''),
      player_name: String(newBooking.player_name || ''),
      player_email: String(newBooking.player_email || ''),
      player_phone: String(newBooking.player_phone || ''),
      owner_id: String(newBooking.owner_id || ''),
      owner_name: String(newBooking.owner_name || ''),
      owner_email: String(newBooking.owner_email || ''),
      owner_phone: String(newBooking.owner_phone || ''),
      date: String(newBooking.date || new Date().toISOString().split('T')[0]),
      time_slot: String(newBooking.time_slot || (Array.isArray(newBooking.time_slots) ? newBooking.time_slots[0] : '6:00 PM - 7:00 PM')),
      time_slots: Array.isArray(newBooking.time_slots) ? newBooking.time_slots : (newBooking.time_slot ? [newBooking.time_slot] : []),
      field_name: String(newBooking.field_name || ''),
      amount: parseInt(newBooking.amount || 1200, 10),
      status: String(newBooking.status || 'Confirmed'),
      payment_status: String(newBooking.payment_status || 'Paid Online'),
      booking_time: String(newBooking.booking_time || new Date().toLocaleString())
    };

    fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings`, {
      method: 'POST',
      headers: {
        'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
        'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates'
      },
      body: JSON.stringify(sbBookingPayload)
    }).catch(() => {});

    // Try posting to backend if available
    fetch('/api/booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newBooking)
    }).catch(() => {});

    try {
      window.dispatchEvent(new CustomEvent('turfify:booking_created', { detail: newBooking }));
    } catch (e) {}

    return newBooking;
  },

  cancelBooking(bookingId) {
    if (!bookingId) return;
    const strId = String(bookingId);
    const bks = this.getBookings();
    const idx = bks.findIndex(b => String(b.id) === strId);

    // 1. Maintain persistent blacklist of cancelled bookings
    try {
      const cancelledList = JSON.parse(localStorage.getItem('turfify_cancelled_bookings') || '[]');
      if (!cancelledList.includes(strId)) {
        cancelledList.push(strId);
        localStorage.setItem('turfify_cancelled_bookings', JSON.stringify(cancelledList));
      }
    } catch (e) {}

    if (idx !== -1) {
      bks[idx].status = 'Cancelled';
      bks[idx].cancelled_at = new Date().toISOString();
      localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(bks));

      // Deduct stats from current user when they cancel
      const cur = this.getCurrentUser();
      if (cur && (!cur.role || cur.role === 'player')) {
        const cancelledBooking = bks[idx];
        const slotsCount = Array.isArray(cancelledBooking.time_slots) ? cancelledBooking.time_slots.length : 1;
        cur.matches_played = Math.max(0, (cur.matches_played || 0) - 1);
        cur.loyalty_pts = Math.max(0, (cur.loyalty_pts || 0) - (25 * slotsCount));
        this.setCurrentUser(cur);
        this.addUser(cur);
      }

      // Dispatch events so all open tabs/windows (owner dashboard, etc.) react immediately
      try {
        window.dispatchEvent(new CustomEvent('turfify:booking_cancelled', { detail: { id: strId } }));
        window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { bookings: bks } }));
      } catch (e) {}

      // Push cancellation to server so it persists across reloads
      fetch('/api/cancel-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: strId })
      }).catch(() => {});

      // Push cancellation to Supabase Cloud (cross-device sync)
      fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?id=eq.${encodeURIComponent(strId)}`, {
        method: 'PATCH',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: 'Cancelled', cancelled_at: new Date().toISOString() })
      }).catch(() => {});
    }
  },

  async deleteBooking(bookingId) {
    if (!bookingId) return;
    const strId = String(bookingId);

    // 1. Add to permanent deleted blacklist — syncWithServer() will never re-add this
    try {
      const deletedList = JSON.parse(localStorage.getItem('turfify_deleted_bookings') || '[]');
      if (!deletedList.includes(strId)) {
        deletedList.push(strId);
        localStorage.setItem('turfify_deleted_bookings', JSON.stringify(deletedList));
      }
    } catch (e) {}

    // 2. Also add to cancelled blacklist so server sync skips it entirely
    try {
      const cancelledList = JSON.parse(localStorage.getItem('turfify_cancelled_bookings') || '[]');
      if (!cancelledList.includes(strId)) {
        cancelledList.push(strId);
        localStorage.setItem('turfify_cancelled_bookings', JSON.stringify(cancelledList));
      }
    } catch (e) {}

    // 3. Remove from local bookings storage immediately
    const bks = this.getBookings().filter(b => String(b.id) !== strId);
    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(bks));
    } catch (e) {}

    // 4. Dispatch events so all open tabs/windows react immediately
    try {
      window.dispatchEvent(new CustomEvent('turfify:booking_deleted', { detail: { id: strId } }));
      window.dispatchEvent(new CustomEvent('turfify:booking_cancelled', { detail: { id: strId } }));
      window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { bookings: bks } }));
    } catch (e) {}

    // 5. Delete from Supabase Cloud with guaranteed completion (cross-device permanent sync)
    try {
      await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?id=eq.${encodeURIComponent(strId)}`, {
        method: 'DELETE',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
        }
      });
    } catch (sbErr) {
      console.warn('Supabase deleteBooking error:', sbErr);
    }

    // 6. Notify server endpoint fallback
    fetch('/api/delete-booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: strId })
    }).catch(() => {});
  },

  async deleteAllOwnerBookings(ownerId, turfId) {
    let bks = this.getBookings();
    const toDeleteIds = [];

    bks = bks.filter(b => {
      const matchOwner = ownerId && (String(b.owner_id) === String(ownerId) || (b.owner_email && b.owner_email.toLowerCase() === String(ownerId).toLowerCase()));
      const matchTurf = turfId && String(b.turf_id) === String(turfId);
      if (turfId ? matchTurf : (matchOwner || !ownerId)) {
        toDeleteIds.push(String(b.id));
        return false;
      }
      return true;
    });

    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.BOOKINGS, JSON.stringify(bks));
      const deletedList = JSON.parse(localStorage.getItem('turfify_deleted_bookings') || '[]');
      toDeleteIds.forEach(id => {
        if (!deletedList.includes(id)) deletedList.push(id);
      });
      localStorage.setItem('turfify_deleted_bookings', JSON.stringify(deletedList));
    } catch (e) {}

    try {
      window.dispatchEvent(new CustomEvent('turfify:booking_deleted', { detail: { ids: toDeleteIds } }));
      window.dispatchEvent(new CustomEvent('turfify:data_synced', { detail: { bookings: bks } }));
    } catch (e) {}

    // Delete matching rows from Supabase Cloud by exact IDs
    if (toDeleteIds.length > 0) {
      try {
        const idList = toDeleteIds.map(id => encodeURIComponent(id)).join(',');
        await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/bookings?id=in.(${idList})`, {
          method: 'DELETE',
          headers: {
            'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
            'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
          }
        });
      } catch (e) {
        console.warn('Supabase bulk delete error:', e);
      }
    }
  },

  // ==========================================================================
  // PLAYER & PLATFORM REVIEWS ENGINE (Supabase Cloud, Approval-Gated, Uploaded Pics Only)
  // ==========================================================================

  getReviews(turfId, opts = {}) {
    try {
      const list = JSON.parse(localStorage.getItem(TURFIFY_STORAGE_KEYS.REVIEWS)) || [];
      const sorted = list.slice().sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      return sorted.filter(r => {
        if (turfId) {
          const isPlatform = r.review_type === 'platform' || r.turf_id === 'turfify-platform';
          if (isPlatform || String(r.turf_id) !== String(turfId)) return false;
        }
        if (opts.approvedOnly && (r.status || 'Approved') !== 'Approved') return false;
        return true;
      });
    } catch {
      return [];
    }
  },

  getPlatformReviews(opts = {}) {
    return this.getReviews(null, {}).filter(r => {
      const isPlatform = r.review_type === 'platform' || r.turf_id === 'turfify-platform';
      if (!isPlatform) return false;
      if (opts.approvedOnly && (r.status || 'Approved') !== 'Approved') return false;
      return true;
    });
  },

  getOwnerTurfReviews(ownerId) {
    const ownerTurfs = this.getOwnerTurfs(ownerId);
    const turfIds = new Set(ownerTurfs.map(t => String(t.id)));
    const turfNames = new Set(ownerTurfs.map(t => (t.name || '').toLowerCase().trim()).filter(Boolean));
    return this.getReviews(null, {}).filter(r => {
      const isPlatform = r.review_type === 'platform' || r.turf_id === 'turfify-platform';
      if (isPlatform) return false;
      if (turfIds.has(String(r.turf_id))) return true;
      if (r.turf_name && turfNames.has(r.turf_name.toLowerCase().trim())) return true;
      return false;
    });
  },

  getPlayerReviews(playerId, playerEmail) {
    const reviews = this.getReviews();
    const cur = this.getCurrentUser();
    const pid = playerId || cur?.id;
    const pemail = (playerEmail || cur?.email || '').toLowerCase().trim();
    return reviews.filter(r => {
      if (pid && r.player_id && String(r.player_id) === String(pid)) return true;
      if (pemail && r.player_email && r.player_email.toLowerCase().trim() === pemail) return true;
      return false;
    });
  },

  async fetchAllReviews() {
    let cloudList = null;
    try {
      const res = await fetch(
        `${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews?select=*&order=created_at.desc`,
        {
          headers: {
            'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
            'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
          }
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) cloudList = json;
      }
    } catch (e) {}

    if (cloudList !== null) {
      let deletedReviews = [];
      try {
        deletedReviews = JSON.parse(localStorage.getItem('turfify_deleted_reviews') || '[]');
      } catch (e) {}
      const cleanCloud = cloudList.filter(r => !deletedReviews.includes(String(r.id)));
      try {
        localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(cleanCloud));
      } catch (e) {}
      return cleanCloud;
    }

    try {
      const apiRes = await fetch('/api/review');
      if (apiRes.ok) {
        const apiJson = await apiRes.json();
        if (Array.isArray(apiJson)) {
          localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(apiJson));
          return apiJson;
        }
      }
    } catch (e) {}

    return this.getReviews();
  },

  async fetchPlatformReviews(approvedOnly = true) {
    await this.fetchAllReviews();
    return this.getPlatformReviews({ approvedOnly });
  },

  async fetchTurfReviews(turfId, approvedOnly = true) {
    if (!turfId) return [];
    let cloudList = null;
    try {
      const res = await fetch(
        `${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews?turf_id=eq.${encodeURIComponent(String(turfId))}&select=*&order=created_at.desc`,
        {
          headers: {
            'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
            'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
          }
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) cloudList = json;
      }
    } catch (e) {}

    if (cloudList !== null) {
      let deletedReviews = [];
      try {
        deletedReviews = JSON.parse(localStorage.getItem('turfify_deleted_reviews') || '[]');
      } catch (e) {}
      const cleanCloud = cloudList.filter(r => !deletedReviews.includes(String(r.id)));

      const allLocal = this.getReviews().filter(r => String(r.turf_id) !== String(turfId));
      const updatedAll = [...cleanCloud, ...allLocal];
      try {
        localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(updatedAll));
      } catch (e) {}
      return approvedOnly
        ? cleanCloud.filter(r => (r.status || 'Approved') === 'Approved')
        : cleanCloud;
    }

    try {
      const apiRes = await fetch(`/api/review?turf_id=${encodeURIComponent(String(turfId))}`);
      if (apiRes.ok) {
        const apiJson = await apiRes.json();
        if (Array.isArray(apiJson) && apiJson.length > 0) {
          return approvedOnly
            ? apiJson.filter(r => (r.status || 'Approved') === 'Approved')
            : apiJson;
        }
      }
    } catch (e) {}

    return this.getReviews(turfId, { approvedOnly });
  },

  async addReview(reviewData) {
    const cur = this.getCurrentUser();
    const reviews = this.getReviews();
    const isPlatform = reviewData.review_type === 'platform' || reviewData.turf_id === 'turfify-platform';
    const uploadedPhotos = Array.isArray(reviewData.photos)
      ? reviewData.photos.filter(p => typeof p === 'string' && p.trim().length > 0).slice(0, 3)
      : [];

    const newReview = {
      id: reviewData.id || ('rev-' + Date.now()),
      turf_id: isPlatform ? 'turfify-platform' : String(reviewData.turf_id || ''),
      turf_name: isPlatform ? 'Turfify Platform' : String(reviewData.turf_name || ''),
      booking_id: isPlatform ? '' : String(reviewData.booking_id || ''),
      player_id: String(reviewData.player_id || cur?.id || ''),
      player_name: String(reviewData.player_name || cur?.name || 'Verified User'),
      player_email: String(reviewData.player_email || cur?.email || ''),
      sport: String(reviewData.sport || ''),
      rating: Math.min(5, Math.max(1, parseInt(reviewData.rating, 10) || 5)),
      review_text: String(reviewData.review_text || '').trim(),
      // Only store uploaded photos; never add any default image
      photos: uploadedPhotos,
      review_type: isPlatform ? 'platform' : 'turf',
      author_role: String(reviewData.author_role || cur?.role || 'player'),
      status: String(reviewData.status || 'Pending'),
      created_at: new Date().toISOString()
    };

    const existingIdx = (!isPlatform && newReview.booking_id)
      ? reviews.findIndex(r => r.booking_id && String(r.booking_id) === String(newReview.booking_id))
      : -1;
    if (existingIdx >= 0) {
      newReview.id = reviews[existingIdx].id;
      reviews[existingIdx] = newReview;
    } else {
      reviews.unshift(newReview);
    }

    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));
    } catch (e) {}

    let savedToSupabase = false;
    try {
      const sbRes = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews`, {
        method: 'POST',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify(newReview)
      });
      savedToSupabase = sbRes.ok;
    } catch (e) {
      console.warn('Supabase addReview error:', e);
    }

    fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newReview)
    }).catch(() => {});

    if (!isPlatform && newReview.turf_id) {
      await this.recalculateTurfRating(newReview.turf_id);
    }

    try {
      window.dispatchEvent(new CustomEvent('turfify:reviews_updated', { detail: { turf_id: newReview.turf_id, review: newReview } }));
    } catch (e) {}

    return { review: newReview, savedToSupabase };
  },

  async updateReviewStatus(reviewId, newStatus) {
    if (!reviewId || !['Pending', 'Approved', 'Rejected'].includes(newStatus)) return false;
    const strId = String(reviewId);
    const reviews = this.getReviews();
    const idx = reviews.findIndex(r => String(r.id) === strId);
    let turfId = null;
    let isPlatform = false;

    if (idx >= 0) {
      reviews[idx].status = newStatus;
      turfId = reviews[idx].turf_id;
      isPlatform = reviews[idx].review_type === 'platform' || turfId === 'turfify-platform';
      try {
        localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(reviews));
      } catch (e) {}
    }

    let ok = false;
    try {
      const sbRes = await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews?id=eq.${encodeURIComponent(strId)}`, {
        method: 'PATCH',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });
      ok = sbRes.ok;
    } catch (e) {
      console.warn('Supabase updateReviewStatus error:', e);
    }

    fetch(`/api/review?id=${encodeURIComponent(strId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: strId, status: newStatus })
    }).catch(() => {});

    if (!isPlatform && turfId) {
      await this.recalculateTurfRating(turfId);
    }

    try {
      window.dispatchEvent(new CustomEvent('turfify:reviews_updated', { detail: { id: strId, status: newStatus, turf_id: turfId } }));
    } catch (e) {}

    return ok;
  },

  async deleteReview(reviewId) {
    if (!reviewId) return;
    const strId = String(reviewId);
    const reviews = this.getReviews();
    const target = reviews.find(r => String(r.id) === strId);
    const turfId = target ? target.turf_id : null;
    const isPlatform = target && (target.review_type === 'platform' || turfId === 'turfify-platform');

    try {
      const deleted = JSON.parse(localStorage.getItem('turfify_deleted_reviews') || '[]');
      if (!deleted.includes(strId)) {
        deleted.push(strId);
        localStorage.setItem('turfify_deleted_reviews', JSON.stringify(deleted));
      }
    } catch (e) {}

    const remaining = reviews.filter(r => String(r.id) !== strId);
    try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.REVIEWS, JSON.stringify(remaining));
    } catch (e) {}

    try {
      await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/reviews?id=eq.${encodeURIComponent(strId)}`, {
        method: 'DELETE',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY
        }
      });
    } catch (e) {}

    fetch(`/api/review?id=${encodeURIComponent(strId)}`, { method: 'DELETE' }).catch(() => {});

    if (!isPlatform && turfId) {
      await this.recalculateTurfRating(turfId);
    }

    try {
      window.dispatchEvent(new CustomEvent('turfify:reviews_updated', { detail: { turf_id: turfId, deletedId: strId } }));
    } catch (e) {}
  },

  async recalculateTurfRating(turfId) {
    if (!turfId || turfId === 'turfify-platform') return;
    const approvedReviews = this.getReviews(turfId, { approvedOnly: true });
    const count = approvedReviews.length;
    const avg = count > 0
      ? Number((approvedReviews.reduce((sum, r) => sum + (parseInt(r.rating, 10) || 5), 0) / count).toFixed(1))
      : 5.0;

    const turfs = this.getTurfs();
    const idx = turfs.findIndex(t => String(t.id) === String(turfId));
    if (idx >= 0) {
      turfs[idx].rating = avg;
      turfs[idx].reviews_count = count;
      try {
        try {
      localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(turfs));
    } catch (quotaErr) {
      // If localStorage 5MB quota is full (e.g. Base64 photos/certs), keep only lightweight fields in localStorage
      try {
        const slimTurfs = turfs.map((t, i) => ({
          ...t,
          registration_cert_file: i === 0 ? '' : undefined,
          images: Array.isArray(t.images) ? t.images.slice(0, 1) : [],
          courts_list: Array.isArray(t.courts_list) ? t.courts_list.map(c => ({ ...c, images: [] })) : undefined
        }));
        localStorage.setItem(TURFIFY_STORAGE_KEYS.TURFS, JSON.stringify(slimTurfs));
      } catch (e2) {
        console.warn('localStorage turf cache full, continuing with cloud save:', e2);
      }
    }
      } catch (e) {}
    }

    try {
      await fetch(`${TURFIFY_SUPABASE_CONFIG.URL}/rest/v1/turfs?id=eq.${encodeURIComponent(String(turfId))}`, {
        method: 'PATCH',
        headers: {
          'apikey': TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Authorization': 'Bearer ' + TURFIFY_SUPABASE_CONFIG.ANON_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ rating: avg, reviews_count: count })
      });
    } catch (e) {}
  }
};

// Initialize immediately
window.TurfifyStore.init();
