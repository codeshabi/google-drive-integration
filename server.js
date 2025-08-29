const express = require('express');
const { google } = require('googleapis');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Google Drive API setup
const SCOPES = ['https://www.googleapis.com/auth/drive'];
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const TOKEN_PATH = path.join(__dirname, 'token.json');

class GoogleDriveService {
  constructor() {
    this.auth = null;
    this.drive = null;
  }

  async authenticate() {
    try {
      const credentials = JSON.parse(await fs.readFile(CREDENTIALS_PATH));
      const { client_secret, client_id, redirect_uris } = credentials.web;
      
      this.auth = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
      
      try {
        const token = JSON.parse(await fs.readFile(TOKEN_PATH));
        this.auth.setCredentials(token);
      } catch (error) {
        console.log('No token found, need to authorize');
        return false;
      }
      
      this.drive = google.drive({ version: 'v3', auth: this.auth });
      return true;
    } catch (error) {
      console.error('Authentication error:', error);
      return false;
    }
  }

  getAuthUrl() {
    return this.auth.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
    });
  }

  async saveToken(code) {
    try {
      const { tokens } = await this.auth.getToken(code);
      this.auth.setCredentials(tokens);
      await fs.writeFile(TOKEN_PATH, JSON.stringify(tokens));
      this.drive = google.drive({ version: 'v3', auth: this.auth });
      return true;
    } catch (error) {
      console.error('Error saving token:', error);
      return false;
    }
  }

  async listFiles(pageSize = 10) {
    try {
      const response = await this.drive.files.list({
        pageSize,
        fields: 'nextPageToken, files(id, name, mimeType, size, createdTime, modifiedTime, webViewLink)',
        orderBy: 'modifiedTime desc'
      });
      return response.data.files;
    } catch (error) {
      console.error('Error listing files:', error);
      return [];
    }
  }

  async uploadFile(filePath, fileName, mimeType) {
    try {
      const fileMetadata = { name: fileName };
      const media = {
        mimeType,
        body: require('fs').createReadStream(filePath)
      };

      const response = await this.drive.files.create({
        resource: fileMetadata,
        media,
        fields: 'id, name, webViewLink'
      });

      return response.data;
    } catch (error) {
      console.error('Error uploading file:', error);
      return null;
    }
  }

  async deleteFile(fileId) {
    try {
      await this.drive.files.delete({ fileId });
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }
}

const driveService = new GoogleDriveService();

// Routes
app.get('/', async (req, res) => {
  const isAuthenticated = await driveService.authenticate();
  
  if (!isAuthenticated) {
    return res.render('auth', {
      title: 'Google Drive Integration',
      authUrl: driveService.getAuthUrl()
    });
  }

  const files = await driveService.listFiles(20);
  res.render('dashboard', {
    title: 'Drive Manager',
    files,
    uploadSuccess: req.query.upload === 'success',
    deleteSuccess: req.query.delete === 'success'
  });
});

app.get('/auth/callback', async (req, res) => {
  const { code } = req.query;
  
  if (!code) {
    return res.redirect('/?error=no_code');
  }

  const success = await driveService.saveToken(code);
  
  if (success) {
    res.redirect('/');
  } else {
    res.redirect('/?error=token_save_failed');
  }
});

app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.redirect('/?error=no_file');
    }

    const result = await driveService.uploadFile(
      req.file.path,
      req.file.originalname,
      req.file.mimetype
    );

    // Clean up local file
    await fs.unlink(req.file.path);

    if (result) {
      res.redirect('/?upload=success');
    } else {
      res.redirect('/?error=upload_failed');
    }
  } catch (error) {
    console.error('Upload error:', error);
    res.redirect('/?error=upload_failed');
  }
});

app.delete('/files/:fileId', async (req, res) => {
  try {
    const success = await driveService.deleteFile(req.params.fileId);
    res.json({ success });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/refresh', async (req, res) => {
  res.redirect('/');
});

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log('Make sure to:');
  console.log('1. Create credentials.json with your Google Drive API credentials');
  console.log('2. Install dependencies: npm install express googleapis multer ejs');
});

module.exports = app;