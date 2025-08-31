const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
require('dotenv').config();
const CONFIG = require('./config');

const app = express();
const PORT = process.env.PORT || CONFIG.API_PORT || 8100;

// CORS configuration for authentication
app.use(cors({
  origin: [`http://localhost:${PORT}`, 'http://127.0.0.1:${PORT}'],
  credentials: true
}));

app.use(express.json());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-default-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true in production with HTTPS
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Passport configuration
app.use(passport.initialize());
app.use(passport.session());

// Google OAuth Strategy
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: `/auth/google/callback`
}, async (accessToken, refreshToken, profile, done) => {
  // In a real app, you would save the user to a database
  const user = {
    id: profile.id,
    name: profile.displayName,
    email: profile.emails[0].value,
    photo: profile.photos[0].value
  };
  return done(null, user);
}));

// Serialize/deserialize user for session
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// Serve static files
app.use(express.static('.'));

// Authentication middleware
const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
};

// Authentication routes
app.get('/auth/google', 
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/' }),
  (req, res) => {
    // Successful authentication, redirect to main app
    res.redirect('/');
  }
);

app.get('/auth/status', (req, res) => {
  if (req.isAuthenticated()) {
    res.json({
      authenticated: true,
      user: req.user
    });
  } else {
    res.json({ authenticated: false });
  }
});

app.post('/auth/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ success: true });
  });
});

// Endpoint to get flashcards
app.get('/api/flashcards', async (req, res) => {
  try {
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    res.json(JSON.parse(data));
  } catch (error) {
    console.error('Error reading flashcards:', error);
    res.status(500).json({ error: 'Failed to load flashcards' });
  }
});

// Endpoint to add a new question
app.post('/api/flashcards/:topic', requireAuth, async (req, res) => {
  try {
    const topic = req.params.topic;
    const newQuestion = req.body;
    
    // Read current data
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    const flashcardsData = JSON.parse(data);
    
    // Add new question to the topic
    if (!flashcardsData[topic]) {
      flashcardsData[topic] = [];
    }
    flashcardsData[topic].push(newQuestion);
    
    // Write updated data back to file
    await fs.writeFile(
      path.join(__dirname, 'flashcards.json'), 
      JSON.stringify(flashcardsData, null, 2)
    );
    
    res.json({ success: true, message: 'Question added successfully' });
  } catch (error) {
    console.error('Error adding question:', error);
    res.status(500).json({ error: 'Failed to add question' });
  }
});

// Endpoint to delete a question
app.delete('/api/flashcards/:topic/:index', requireAuth, async (req, res) => {
  try {
    const topic = req.params.topic;
    const index = parseInt(req.params.index);
    
    // Read current data
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    const flashcardsData = JSON.parse(data);
    
    // Check if topic and index exist
    if (!flashcardsData[topic] || !flashcardsData[topic][index]) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    // Remove the question
    flashcardsData[topic].splice(index, 1);
    
    // Write updated data back to file
    await fs.writeFile(
      path.join(__dirname, 'flashcards.json'), 
      JSON.stringify(flashcardsData, null, 2)
    );
    
    res.json({ success: true, message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

// Endpoint to generate AI question using Anthropic
app.post('/api/generate-question', requireAuth, async (req, res) => {
  try {
    const { topic } = req.body;
    
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'API key not configured' });
    }
    
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 500,
        messages: [{
          role: 'user',
          content: `Generate a single multiple choice question for IB Business Management on the topic of "${topic}". 
          
          Return ONLY a JSON object in this exact format (no markdown, no extra text):
          {
            "question": "the question text",
            "choices": ["choice A", "choice B", "choice C", "choice D"],
            "correct": 0,
            "hint": "a helpful hint"
          }
          
          The correct field should be the index (0-3) of the correct answer.
          Make the question relevant for IB exam preparation in India.`
        }]
      })
    });
    
    if (!response.ok) {
      throw new Error('Failed to generate question from AI');
    }
    
    const data = await response.json();
    const content = data.content[0].text;
    
    // Parse the JSON from the response
    try {
      const questionData = JSON.parse(content);
      res.json(questionData);
    } catch (parseError) {
      // If parsing fails, try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const questionData = JSON.parse(jsonMatch[0]);
        res.json(questionData);
      } else {
        throw new Error('Failed to parse AI response');
      }
    }
    
  } catch (error) {
    console.error('Error generating AI question:', error);
    res.status(500).json({ error: 'Failed to generate question' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log('Open index.html in your browser to use the app');
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log('⚠️  Warning: ANTHROPIC_API_KEY not found in .env file. AI generation will not work.');
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.log('⚠️  Warning: Google OAuth credentials not found in .env file. Authentication will not work.');
    console.log('   Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file.');
  }
});