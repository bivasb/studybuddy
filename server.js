const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const mongoose = require('mongoose');
require('dotenv').config();
const CONFIG = require('./config');

const app = express();
const PORT = process.env.PORT || CONFIG.API_PORT || 8100;

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/studybuddy';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  name: String,
  email: String,
  photo: String,
  questionSets: {
    type: Map,
    of: [{
      question: String,
      choices: [String],
      correct: Number,
      hint: String
    }],
    default: {}
  },
  progress: {
    type: Map,
    of: {
      totalQuestions: { type: Number, default: 0 },
      correctAnswers: { type: Number, default: 0 },
      totalAttempts: { type: Number, default: 0 },
      lastStudied: { type: Date, default: null },
      accuracy: { type: Number, default: 0 },
      questionsAttempted: { type: [Number], default: [] }
    },
    default: {}
  },
  isInitialized: { type: Boolean, default: false }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Helper function to load default flashcards
async function loadDefaultFlashcards() {
  try {
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading default flashcards:', error);
    return {};
  }
}

// Helper function to initialize user's question sets with default questions
async function initializeUserQuestionSets(user) {
  if (user.isInitialized) return user;
  
  const defaultQuestions = await loadDefaultFlashcards();
  user.questionSets = new Map();
  
  // Clone default questions for each topic
  for (const [topic, questions] of Object.entries(defaultQuestions)) {
    user.questionSets.set(topic, [...questions]); // Create a copy
  }
  
  user.isInitialized = true;
  await user.save();
  return user;
}

// CORS configuration for authentication
app.use(cors({
  origin: ['https://studybuddy.bbiswas.com', 'http://localhost:3000', `http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`],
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
  callbackURL: process.env.NODE_ENV === 'production' 
    ? 'https://studybuddy.bbiswas.com/auth/google/callback'
    : `http://localhost:${PORT}/auth/google/callback`
}, async (accessToken, refreshToken, profile, done) => {
  try {
    // Check if user already exists
    let user = await User.findOne({ googleId: profile.id });
    
    if (user) {
      // Update existing user info
      user.name = profile.displayName;
      user.email = profile.emails[0].value;
      user.photo = profile.photos[0].value;
      await user.save();
      
      // Initialize question sets if not already done
      user = await initializeUserQuestionSets(user);
    } else {
      // Create new user
      user = new User({
        googleId: profile.id,
        name: profile.displayName,
        email: profile.emails[0].value,
        photo: profile.photos[0].value
      });
      await user.save();
      
      // Initialize with default questions
      user = await initializeUserQuestionSets(user);
    }
    
    return done(null, user);
  } catch (error) {
    console.error('Error in Google Strategy:', error);
    return done(error, null);
  }
}));

// Serialize/deserialize user for session
passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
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

// Endpoint to get flashcards (user's complete question sets)
app.get('/api/flashcards', async (req, res) => {
  try {
    if (req.isAuthenticated()) {
      // Return user's complete question sets
      const user = await User.findById(req.user._id);
      if (user && user.questionSets && user.questionSets.size > 0) {
        // Convert Map to plain object for JSON response
        const questionSetsObj = {};
        for (const [topic, questions] of user.questionSets.entries()) {
          questionSetsObj[topic] = questions;
        }
        res.json(questionSetsObj);
      } else {
        // Fallback to default questions if user not initialized
        const defaultFlashcards = await loadDefaultFlashcards();
        res.json(defaultFlashcards);
      }
    } else {
      // Return default questions for unauthenticated users
      const defaultFlashcards = await loadDefaultFlashcards();
      res.json(defaultFlashcards);
    }
  } catch (error) {
    console.error('Error loading flashcards:', error);
    res.status(500).json({ error: 'Failed to load flashcards' });
  }
});

// Endpoint to add a new question to user's question sets
app.post('/api/flashcards/:topic', requireAuth, async (req, res) => {
  try {
    const topic = req.params.topic;
    const newQuestion = req.body;
    
    // Find the user and add the question to their question sets
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Ensure user is initialized
    await initializeUserQuestionSets(user);
    
    // Get existing questions for this topic or initialize empty array
    const existingQuestions = user.questionSets.get(topic) || [];
    existingQuestions.push(newQuestion);
    
    // Update the topic with the new question
    user.questionSets.set(topic, existingQuestions);
    
    // Save the user document
    await user.save();
    
    res.json({ success: true, message: 'Question added successfully' });
  } catch (error) {
    console.error('Error adding question:', error);
    res.status(500).json({ error: 'Failed to add question' });
  }
});

// Endpoint to delete a question from user's question sets
app.delete('/api/flashcards/:topic/:index', requireAuth, async (req, res) => {
  try {
    const topic = req.params.topic;
    const index = parseInt(req.params.index);
    
    // Find the user
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Ensure user is initialized
    await initializeUserQuestionSets(user);
    
    // Get user's questions for this topic
    const userQuestions = user.questionSets.get(topic) || [];
    
    // Check if index is valid
    if (index < 0 || index >= userQuestions.length) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    // Remove the question from user's question set
    userQuestions.splice(index, 1);
    user.questionSets.set(topic, userQuestions);
    await user.save();
    
    res.json({ success: true, message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

// Endpoint to get user's progress data
app.get('/api/progress', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Calculate overall stats
    let totalQuestionsStudied = 0;
    let totalCorrect = 0;
    let totalAttempts = 0;
    const subjects = {};
    const needsAttention = [];
    
    // Process each subject's progress
    for (const [topic, progress] of user.progress.entries()) {
      totalQuestionsStudied += progress.questionsAttempted?.length || 0;
      totalCorrect += progress.correctAnswers || 0;
      totalAttempts += progress.totalAttempts || 0;
      
      const accuracy = progress.totalAttempts > 0 ? (progress.correctAnswers / progress.totalAttempts) * 100 : 0;
      
      subjects[topic] = {
        correctAnswers: progress.correctAnswers || 0,
        totalAttempts: progress.totalAttempts || 0,
        accuracy: accuracy,
        lastStudied: progress.lastStudied
      };
      
      // Check if subject needs attention
      if (progress.totalAttempts >= 5 && accuracy < 70) {
        needsAttention.push({
          name: topic,
          reason: `Low accuracy: ${Math.round(accuracy)}%`
        });
      } else if (progress.lastStudied && new Date() - new Date(progress.lastStudied) > 7 * 24 * 60 * 60 * 1000) {
        needsAttention.push({
          name: topic,
          reason: `Not studied for over a week`
        });
      }
    }
    
    const overallAccuracy = totalAttempts > 0 ? (totalCorrect / totalAttempts) * 100 : 0;
    
    // Calculate study streak (simplified - consecutive days with activity)
    const studyStreak = calculateStudyStreak(user);
    
    res.json({
      totalQuestionsStudied,
      overallAccuracy,
      studyStreak,
      subjects,
      needsAttention
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({ error: 'Failed to fetch progress' });
  }
});

// Endpoint to track quiz progress
app.post('/api/progress/track', requireAuth, async (req, res) => {
  try {
    const { topic, correct, questionIndex } = req.body;
    const user = await User.findById(req.user._id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Initialize progress if it doesn't exist
    if (!user.progress) {
      user.progress = new Map();
    }
    
    // Get or create progress for this topic
    let topicProgress = user.progress.get(topic) || {
      totalQuestions: 0,
      correctAnswers: 0,
      totalAttempts: 0,
      lastStudied: null,
      accuracy: 0,
      questionsAttempted: []
    };
    
    // Update progress
    topicProgress.totalAttempts++;
    if (correct) {
      topicProgress.correctAnswers++;
    }
    topicProgress.lastStudied = new Date();
    
    // Add question index to array if not already present
    if (!topicProgress.questionsAttempted.includes(questionIndex)) {
      topicProgress.questionsAttempted.push(questionIndex);
    }
    
    topicProgress.accuracy = topicProgress.totalAttempts > 0 ? 
      (topicProgress.correctAnswers / topicProgress.totalAttempts) * 100 : 0;
    
    // Save back to user
    user.progress.set(topic, topicProgress);
    await user.save();
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error tracking progress:', error);
    res.status(500).json({ error: 'Failed to track progress' });
  }
});

// Helper function to calculate study streak
function calculateStudyStreak(user) {
  if (!user.progress || user.progress.size === 0) return 0;
  
  // Simple implementation - count recent activity
  let streak = 0;
  const now = new Date();
  
  for (const [topic, progress] of user.progress.entries()) {
    if (progress.lastStudied) {
      const daysSince = Math.floor((now - new Date(progress.lastStudied)) / (1000 * 60 * 60 * 24));
      if (daysSince <= 1) {
        streak = Math.max(streak, 1);
      }
    }
  }
  
  return streak;
}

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
  if (!process.env.MONGODB_URI) {
    console.log('⚠️  Warning: MONGODB_URI not found in .env file. Using default: mongodb://localhost:27017/studybuddy');
    console.log('   For production, set MONGODB_URI in your .env file.');
  }
});