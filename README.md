# Google Drive Integration

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Google OAuth:**
   - Copy `credentials.json.template` to `credentials.json`
   - Replace placeholder values with your actual Google OAuth credentials
   - Get credentials from [Google Cloud Console](https://console.cloud.google.com/)

3. **Environment Variables:**
   - Copy `.env.sample` to `.env` (if applicable)
   - Fill in required environment variables

4. **Run the application:**
   ```bash
   npm start
   ```

## Security Notes

- Never commit `credentials.json` or `token.json` to version control
- Keep your OAuth credentials secure
- Use environment variables for production deployments

## File Structure

- `credentials.json` - Google OAuth credentials (not tracked by Git)
- `token.json` - OAuth tokens (not tracked by Git)
- `uploads/` - File upload directory
- `views/` - EJS templates