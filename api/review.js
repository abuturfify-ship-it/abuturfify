const fs = require('fs');
const path = require('path');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const dbPath = path.join(__dirname, '..', 'turfify_database.json');
  let db = { turfs: [], bookings: [], users: [], reviews: [] };
  try {
    if (fs.existsSync(dbPath)) {
      db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    }
  } catch (e) {}
  if (!Array.isArray(db.reviews)) db.reviews = [];

  if (req.method === 'GET') {
    const turfId = (req.query?.turf_id || '').trim();
    const list = turfId
      ? db.reviews.filter(r => String(r.turf_id) === turfId)
      : db.reviews;
    return res.status(200).json(list);
  }

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    body = body || {};

    if (!body.turf_id || !body.rating || !body.review_text) {
      return res.status(400).json({ error: 'Missing required review fields' });
    }

    const isPlatform = body.review_type === 'platform' || body.turf_id === 'turfify-platform';
    const review = {
      id: String(body.id || 'rev-' + Date.now()),
      turf_id: isPlatform ? 'turfify-platform' : String(body.turf_id),
      turf_name: isPlatform ? 'Turfify Platform' : String(body.turf_name || ''),
      booking_id: String(body.booking_id || ''),
      player_id: String(body.player_id || ''),
      player_name: String(body.player_name || 'Verified User'),
      player_email: String(body.player_email || ''),
      sport: String(body.sport || ''),
      rating: Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5)),
      review_text: String(body.review_text).trim(),
      // Only store uploaded photos; never add default photos
      photos: Array.isArray(body.photos) ? body.photos.filter(Boolean).slice(0, 3) : [],
      review_type: isPlatform ? 'platform' : 'turf',
      author_role: String(body.author_role || 'player'),
      status: String(body.status || 'Pending'),
      created_at: body.created_at || new Date().toISOString()
    };

    const idx = db.reviews.findIndex(r => String(r.id) === review.id);
    if (idx >= 0) db.reviews[idx] = review;
    else db.reviews.unshift(review);

    try { fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8'); } catch (e) {}
    return res.status(200).json({ success: true, review });
  }

  if (req.method === 'PATCH') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    body = body || {};
    const reviewId = String(body.id || req.query?.id || '').trim();
    const newStatus = String(body.status || '').trim();
    if (!reviewId || !['Pending', 'Approved', 'Rejected'].includes(newStatus)) {
      return res.status(400).json({ error: 'Invalid review id or status' });
    }
    const idx = db.reviews.findIndex(r => String(r.id) === reviewId);
    if (idx >= 0) {
      db.reviews[idx].status = newStatus;
      try { fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8'); } catch (e) {}
      return res.status(200).json({ success: true, review: db.reviews[idx] });
    }
    return res.status(404).json({ error: 'Review not found' });
  }

  if (req.method === 'DELETE') {
    const reviewId = (req.query?.id || '').trim();
    if (!reviewId) return res.status(400).json({ error: 'Missing review id' });
    db.reviews = db.reviews.filter(r => String(r.id) !== reviewId);
    try { fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8'); } catch (e) {}
    return res.status(200).json({ success: true, id: reviewId });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
