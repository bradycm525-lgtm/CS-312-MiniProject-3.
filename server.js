const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

let dbReady = false;

const memoryStore = {
  profile: {
    id: 1,
    username: 'Brady Monroe',
    email: 'bcm343@nau.edu',
    bio: 'CS 312 Student & Developer'
  },
  accounts: [
    { id: 1, user_id: 1, platform: 'Facebook', account_handle: '@bradymonroe525', followers_count: 1840, engagement_rate: 3.85, reach_count: 11200 },
    { id: 2, user_id: 1, platform: 'Twitter', account_handle: '@anotherCYBstudent', followers_count: 2490, engagement_rate: 5.1, reach_count: 16800 },
    { id: 3, user_id: 1, platform: 'Instagram', account_handle: '@goingtoNAU', followers_count: 3120, engagement_rate: 6.45, reach_count: 22400 }
  ],
  posts: [
    { id: 1, account_id: 1, platform: 'Facebook', post_type: 'feed', author: 'THE FBI', content: 'Check out our 10 most wanted list!', likes: 142, comments_count: 18, shares_count: 12, created_at: new Date(Date.now() - 3600000 * 5).toISOString() },
    { id: 2, account_id: 1, platform: 'Facebook', post_type: 'own_post', author: 'Brady Monroe', content: 'I just found out how to make a cool website like this', likes: 64, comments_count: 9, shares_count: 5, created_at: new Date(Date.now() - 3600000 * 4).toISOString() },
    { id: 3, account_id: 2, platform: 'Twitter', post_type: 'feed', author: '@POTUS', content: 'Everything is now free for everyone.', likes: 318, comments_count: 27, shares_count: 44, created_at: new Date(Date.now() - 3600000 * 3).toISOString() },
    { id: 4, account_id: 2, platform: 'Twitter', post_type: 'own_post', author: '@anotherCYBstudent', content: 'I saw a really cute kitten today.', likes: 89, comments_count: 11, shares_count: 14, created_at: new Date(Date.now() - 3600000 * 2).toISOString() },
    { id: 5, account_id: 3, platform: 'Instagram', post_type: 'feed', author: '@flagstaff_news', content: 'We have no news?!', likes: 512, comments_count: 34, shares_count: 29, created_at: new Date(Date.now() - 3600000 * 1).toISOString() },
    { id: 6, account_id: 3, platform: 'Instagram', post_type: 'own_post', author: '@goingtoNAU', content: 'I havent slept in 63 hours', likes: 176, comments_count: 15, shares_count: 8, created_at: new Date(Date.now() - 1800000).toISOString() }
  ],
  scheduledPosts: [
    { id: 1, user_id: 1, platform: 'Twitter', account_handle: '@anotherCYBstudent', content: 'Now mixing redbull and coffee together.', scheduled_for: new Date(Date.now() + 3600000 * 2).toISOString(), status: 'scheduled' },
    { id: 2, user_id: 1, platform: 'Instagram', account_handle: '@goingtoNAU', content: 'Here is the mixture of caffeine overdose', scheduled_for: new Date(Date.now() + 86400000).toISOString(), status: 'scheduled' },
    { id: 3, user_id: 1, platform: 'Facebook', account_handle: '@bradymonroe525', content: 'I dont know what to put on here', scheduled_for: new Date(Date.now() + 86400000 * 2).toISOString(), status: 'scheduled' }
  ],
  analytics: [
    { platform: 'Facebook', followers: 1840, reach: 11200, engagement_rate: 3.85, demographics_top_region: 'US & Canada (70%)', history: [1780, 1792, 1805, 1814, 1825, 1833, 1840] },
    { platform: 'Twitter', followers: 2490, reach: 16800, engagement_rate: 5.1, demographics_top_region: 'North America (67%)', history: [2390, 2408, 2425, 2440, 2462, 2476, 2490] },
    { platform: 'Instagram', followers: 3120, reach: 22400, engagement_rate: 6.45, demographics_top_region: 'Ages 18-34 (64%)', history: [2980, 3005, 3030, 3058, 3080, 3102, 3120] }
  ]
};

async function initDatabase() {
  try {
    await pool.query('SELECT 1');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        bio TEXT
      );
      CREATE TABLE IF NOT EXISTS connected_accounts (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        platform VARCHAR(20) NOT NULL,
        account_handle VARCHAR(100) NOT NULL,
        access_token TEXT DEFAULT 'mock_token_123',
        followers_count INT DEFAULT 1200,
        engagement_rate NUMERIC(5,2) DEFAULT 4.20,
        reach_count INT DEFAULT 8500
      );
      CREATE TABLE IF NOT EXISTS social_posts (
        id SERIAL PRIMARY KEY,
        account_id INT REFERENCES connected_accounts(id) ON DELETE CASCADE,
        platform VARCHAR(20) NOT NULL,
        post_type VARCHAR(20) NOT NULL,
        author VARCHAR(100) NOT NULL,
        content TEXT NOT NULL,
        likes INT DEFAULT 0,
        comments_count INT DEFAULT 0,
        shares_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS scheduled_posts (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        platform VARCHAR(20) NOT NULL,
        account_handle VARCHAR(100) NOT NULL,
        content TEXT NOT NULL,
        scheduled_for TIMESTAMP NOT NULL,
        status VARCHAR(20) DEFAULT 'scheduled',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS analytics_snapshots (
        id SERIAL PRIMARY KEY,
        platform VARCHAR(20) NOT NULL,
        recorded_date DATE NOT NULL,
        followers INT NOT NULL,
        reach INT NOT NULL,
        engagement_rate NUMERIC(5,2) NOT NULL,
        demographics_top_region VARCHAR(80) DEFAULT 'North America (64%)'
      );
    `);

    const userCheck = await pool.query('SELECT COUNT(*) FROM users');
    if (Number(userCheck.rows[0].count) === 0) {
      await pool.query(
        'INSERT INTO users (username, email, bio) VALUES ($1, $2, $3)',
        [memoryStore.profile.username, memoryStore.profile.email, memoryStore.profile.bio]
      );
      for (const acc of memoryStore.accounts) {
        await pool.query(
          'INSERT INTO connected_accounts (user_id, platform, account_handle, followers_count, engagement_rate, reach_count) VALUES (1, $1, $2, $3, $4, $5)',
          [acc.platform, acc.account_handle, acc.followers_count, acc.engagement_rate, acc.reach_count]
        );
      }
      for (const p of memoryStore.posts) {
        await pool.query(
          'INSERT INTO social_posts (account_id, platform, post_type, author, content, likes, comments_count, shares_count, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
          [p.account_id, p.platform, p.post_type, p.author, p.content, p.likes, p.comments_count, p.shares_count, p.created_at]
        );
      }
      for (const sp of memoryStore.scheduledPosts) {
        await pool.query(
          'INSERT INTO scheduled_posts (user_id, platform, account_handle, content, scheduled_for, status) VALUES (1, $1, $2, $3, $4, $5)',
          [sp.platform, sp.account_handle, sp.content, sp.scheduled_for, sp.status]
        );
      }
      for (const snap of memoryStore.analytics) {
        for (let i = 0; i < snap.history.length; i++) {
          const offset = snap.history.length - 1 - i;
          await pool.query(
            `INSERT INTO analytics_snapshots (platform, recorded_date, followers, reach, engagement_rate, demographics_top_region)
             VALUES ($1, CURRENT_DATE - ($2 || ' days')::INTERVAL, $3, $4, $5, $6)`,
            [snap.platform, offset, snap.history[i], Math.round(snap.reach * (0.84 + i * 0.026)), snap.engagement_rate, snap.demographics_top_region]
          );
        }
      }
    }

    dbReady = true;
    console.log('PostgreSQL connected and initialized.');
  } catch (err) {
    dbReady = false;
    console.warn('PostgreSQL unavailable, using in-memory store:', err.message);
  }
}

initDatabase();

app.get('/api/profile', async (req, res) => {
  if (!dbReady) return res.json(memoryStore.profile);
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = 1');
    res.json(result.rows[0] || memoryStore.profile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profile', async (req, res) => {
  const { username, email, bio } = req.body;
  if (!dbReady) {
    memoryStore.profile = { ...memoryStore.profile, username, email, bio };
    return res.json(memoryStore.profile);
  }
  try {
    const result = await pool.query(
      'UPDATE users SET username = $1, email = $2, bio = $3 WHERE id = 1 RETURNING *',
      [username, email, bio]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/accounts', async (req, res) => {
  if (!dbReady) return res.json(memoryStore.accounts);
  try {
    const result = await pool.query('SELECT * FROM connected_accounts WHERE user_id = 1 ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/accounts', async (req, res) => {
  const { platform, account_handle } = req.body;
  if (!dbReady) {
    const newAcc = {
      id: memoryStore.accounts.length + 1,
      user_id: 1,
      platform,
      account_handle,
      followers_count: 950,
      engagement_rate: 4.5,
      reach_count: 6200
    };
    memoryStore.accounts.push(newAcc);
    memoryStore.posts.unshift({
      id: memoryStore.posts.length + 1,
      account_id: newAcc.id,
      platform,
      post_type: 'feed',
      author: `${platform} Sync`,
      content: `Connected ${account_handle} to your workspace.`,
      likes: 12,
      comments_count: 2,
      shares_count: 1,
      created_at: new Date().toISOString()
    });
    return res.json(newAcc);
  }
  try {
    const newAccount = await pool.query(
      `INSERT INTO connected_accounts (user_id, platform, account_handle, followers_count, engagement_rate, reach_count)
       VALUES (1, $1, $2, 950, 4.50, 6200) RETURNING *`,
      [platform, account_handle]
    );
    await pool.query(
      `INSERT INTO social_posts (account_id, platform, post_type, author, content, likes, comments_count, shares_count)
       VALUES ($1, $2, $3, $4, $5, 12, 2, 1)`,
      [newAccount.rows[0].id, platform, 'feed', `${platform} Sync`, `Connected ${account_handle} to your workspace.`]
    );
    res.json(newAccount.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/accounts/:id', async (req, res) => {
  const accountId = Number(req.params.id);
  if (!dbReady) {
    memoryStore.accounts = memoryStore.accounts.filter((a) => a.id !== accountId);
    return res.json({ deleted: accountId });
  }
  try {
    await pool.query('DELETE FROM connected_accounts WHERE id = $1', [accountId]);
    res.json({ deleted: accountId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/posts', async (req, res) => {
  if (!dbReady) return res.json(memoryStore.posts);
  try {
    const result = await pool.query('SELECT * FROM social_posts ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/posts/sync', async (req, res) => {
  const platforms = ['Facebook', 'Twitter', 'Instagram'];
  const sampleItems = [
    { platform: 'Twitter', author: '@brady_codes', content: 'Live sync check: unified feed latency under 120ms.', post_type: 'feed', likes: 24, comments_count: 3, shares_count: 4 },
    { platform: 'Instagram', author: '@flagstaff_views', content: 'Afternoon light across northern Arizona.', post_type: 'feed', likes: 198, comments_count: 14, shares_count: 9 },
    { platform: 'Facebook', author: 'Brady Monroe', content: 'Published new scheduled content batch.', post_type: 'own_post', likes: 47, comments_count: 6, shares_count: 2 }
  ];
  const pick = sampleItems[Math.floor(Math.random() * sampleItems.length)] || {
    platform: platforms[0],
    author: 'System Sync',
    content: 'Feed synchronized.',
    post_type: 'feed',
    likes: 10,
    comments_count: 1,
    shares_count: 1
  };

  if (!dbReady) {
    const created = {
      id: Date.now(),
      account_id: 1,
      ...pick,
      created_at: new Date().toISOString()
    };
    memoryStore.posts.unshift(created);
    return res.json(created);
  }

  try {
    const accRes = await pool.query('SELECT id FROM connected_accounts WHERE platform = $1 LIMIT 1', [pick.platform]);
    const accountId = accRes.rows[0]?.id || 1;
    const result = await pool.query(
      `INSERT INTO social_posts (account_id, platform, post_type, author, content, likes, comments_count, shares_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [accountId, pick.platform, pick.post_type, pick.author, pick.content, pick.likes, pick.comments_count, pick.shares_count]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/scheduled-posts', async (req, res) => {
  if (!dbReady) return res.json(memoryStore.scheduledPosts);
  try {
    const result = await pool.query('SELECT * FROM scheduled_posts WHERE user_id = 1 ORDER BY scheduled_for ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/scheduled-posts', async (req, res) => {
  const { platform, account_handle, content, scheduled_for } = req.body;
  if (!dbReady) {
    const item = {
      id: Date.now(),
      user_id: 1,
      platform,
      account_handle,
      content,
      scheduled_for,
      status: 'scheduled'
    };
    memoryStore.scheduledPosts.push(item);
    return res.json(item);
  }
  try {
    const result = await pool.query(
      `INSERT INTO scheduled_posts (user_id, platform, account_handle, content, scheduled_for, status)
       VALUES (1, $1, $2, $3, $4, 'scheduled') RETURNING *`,
      [platform, account_handle, content, scheduled_for]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/scheduled-posts/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!dbReady) {
    memoryStore.scheduledPosts = memoryStore.scheduledPosts.filter((item) => item.id !== id);
    return res.json({ deleted: id });
  }
  try {
    await pool.query('DELETE FROM scheduled_posts WHERE id = $1', [id]);
    res.json({ deleted: id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analytics', async (req, res) => {
  if (!dbReady) return res.json(memoryStore.analytics);
  try {
    const accRes = await pool.query('SELECT * FROM connected_accounts WHERE user_id = 1');
    const snapRes = await pool.query('SELECT * FROM analytics_snapshots ORDER BY recorded_date ASC');
    const grouped = accRes.rows.map((acc) => {
      const snaps = snapRes.rows.filter((s) => s.platform === acc.platform);
      return {
        platform: acc.platform,
        followers: acc.followers_count,
        reach: acc.reach_count,
        engagement_rate: Number(acc.engagement_rate),
        demographics_top_region: snaps[snaps.length - 1]?.demographics_top_region || 'North America (65%)',
        history: snaps.length ? snaps.map((s) => s.followers) : [acc.followers_count]
      };
    });
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
