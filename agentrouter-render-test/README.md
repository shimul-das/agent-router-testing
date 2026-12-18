# AgentRouter Render API Test

## Deploy on Render
1. Create a **Web Service** and upload this project (or push the extracted folder to a Git repository).
2. Runtime: **Node**.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Add these Environment Variables in Render:
   - `AGENTROUTER_API_KEY` = your newly generated AgentRouter API key
   - `AGENTROUTER_BASE_URL` = `https://agentrouter.org/v1`
   - `AGENTROUTER_MODEL` = `gpt-5.5` (change to a model enabled for your key)
6. Deploy, open the Render URL, and click **Send test request**.
7. Health check: `/health`

## Security
Do not put the API key in `public/index.html`, frontend JavaScript, source control, or a public screenshot. The key shared in chat should be revoked/rotated immediately and replaced with a new key in Render Environment Variables.

## Important compatibility note
This app sends a standard server-side OpenAI-compatible request to `POST /v1/chat/completions`. Some AgentRouter deployments may apply client/WAF restrictions to generic HTTP clients. If you receive `unauthorized client detected` or a similar WAF response, this simple Render test cannot establish that the key is invalid; use AgentRouter's documented supported client/integration or contact its support. This project intentionally does not spoof client fingerprints or bypass access controls.
