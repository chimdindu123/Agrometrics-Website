AGROMETRICS — FULL FIGMA-INSPIRED WEBSITE + WORKING LOCAL BACKEND
Beginner-friendly HTML, CSS, JavaScript and Node.js. No extra npm packages are required.

PROJECT FILES
- index.html        All main screens and forms
- style.css         Figma-inspired colours, cards, charts and mobile layout
- script.js         Page navigation, forms, search, filters and backend requests
- server.js         Node.js backend, authentication and saved harvest records
- package.json      Simple start command
- data/users.json   Created/saved user accounts (passwords are hashed)
- data/harvests.json Saved harvest records by user
- assets/           Images and the supplied Figma colour palette

HOW TO RUN (ON YOUR COMPUTER)
1. Extract this ZIP to a folder.
2. Install Node.js 18 or newer if it is not already installed.
3. Open the extracted folder in Visual Studio Code.
4. In VS Code, choose Terminal → New Terminal.
5. Run: npm start
   (You can also run: node server.js)
6. Wait for: AgroMetrics running at http://localhost:3000
7. Open http://localhost:3000 in your browser.

IMPORTANT: Do not double-click index.html. The backend must be running so sign-up,
sign-in, verification, password reset and saved harvests can work.

AUTHENTICATION FEATURES
- Sign up with name, email, farm type, optional location and password
- Password confirmation on the page
- Five-digit email verification code with resend countdown (local development demo)
- Sign in and sign out
- Forgot password and reset code flow
- Passwords are hashed with Node's built-in scrypt function
- Session uses an HttpOnly cookie

LOCAL VERIFICATION / PASSWORD RESET CODE
This project has no email provider connected. In local development the code is shown
on the screen and printed in the terminal. This lets you test the full flow without
an email service. Before public deployment, connect a real email service and do not
send demo codes to the browser. Set NODE_ENV=production for deployment; production
responses will not return the code.

SCREENS AND INTERACTIONS
- Sign up, sign in, email verification, forgot password and reset password
- Dashboard with KPI cards, revenue chart, crop summary, yield performance and data coverage
- Crop board with crop cards, revenue/yield-gap filters and search
- Insights and report-based recommendations
- Account profile and preferences
- Add harvest form; entries are saved to the backend and linked to the signed-in account
- Responsive sidebar and bottom navigation for phone screens, with Figma-style home, market, tractor/farm and profile icons

ABOUT THE FIGMA IMPLEMENTATION
The Figma board was a large exported canvas. This project recreates its main page layouts,
visual style and important authentication/account flows in simple code. It is a practical
Figma-inspired implementation, not a pixel-perfect reproduction of every tiny component
or every frame at its original dimensions.

DATA AND ACCURACY
The dashboard figures are from the supplied Agrometrics analysis report and describe the
historical 2018–2023 dataset, not live farm activity. Summary figures include:
- 4,900 unique records; 50 farms; 18 crops; 32 LGAs; 6 regions
- Reported revenue ₦175.07B and production cost ₦21.51B
- Actual yield about 1.23M tons compared with expected 1.44M tons
- Yield gap 15.1%; direct loss 64,520 tons
- Pepper, Onion and Yam are the leading crops by reported revenue
- Commercial farms account for 88.1% of revenue; smallholders account for 2.8%

Some crop-level values are shown only where they were available in the report. Cards and
pooled-lot examples are not real market offers. Seasonal and recommendation text is for
planning discussion and is not live agronomic advice.

BEGINNER CODE GUIDE
- HTML: labels and structure of each screen
- CSS: colours, spacing, cards and responsive phone layout
- JavaScript: click handlers, validation, filtering and fetch() requests
- server.js: receives form data, checks passwords and saves user/harvest data
- JSON files: simple local storage for this project; suitable for learning/demo, not a
  high-traffic production database

SECURITY / DEPLOYMENT NOTE
The backend includes basic validation, password hashing, HttpOnly session cookies and
simple rate limiting. For a real public service, use HTTPS, a production database,
stronger session storage, CSRF protection, email delivery, monitoring and security review.
Do not upload your data/users.json file to a public repository after real users register.


FIGMA UI UPDATE
The current UI follows the supplied AgroMetrics screens more closely, including the exact supplied logo artwork, icon types and placement, tractor symbol for My Farm, dashboard KPI icons, calendar/season icon, crop-card arrows, pooled-lot location and progress details, profile settings icons, and the three profile summary cards. The five dashboard KPI cards swipe horizontally on phones. Authentication fields include email/password icons and show/hide password controls.

The existing email/password backend, email-code verification (local demo code), password reset, profile update and harvest record API remain connected. OAuth buttons are visual placeholders and display a message because Google/Apple provider credentials were not configured. Marketplace pooled lots and buyer requests are design/sample content; joining a lot or posting a live buyer listing is not connected to a real marketplace service.

The analytics displayed on the pages are historical project figures, not live market prices or real-time farm monitoring.


RENDER DEMO VERIFICATION CODE
To display the verification code on the deployed verification screen:
1. Open your backend Web Service in Render.
2. Select Environment (or Environment Variables).
3. Add a variable named DEMO_MODE with the value true. Use lowercase true.
4. Save the changes. Render will redeploy/restart the service.
5. Open the deployed website, create a new account, and look below the verification text for “Demo verification code”.
6. Enter the displayed five-digit code into the five boxes and press Verify account. The resend control becomes available after its five-minute countdown.

The code is returned by the backend only when DEMO_MODE=true (or while running outside production). It is also printed in the Render service logs. This is for demonstrations only; turn DEMO_MODE off for a real production service because anyone can see the code.


REFERENCE DESIGN UPDATE — DECEMBER 2026
The supplied desktop and mobile reference frames have been applied to the existing project.
The desktop sidebar and content proportions are adjusted to the reference dashboard. Mobile
screens now use the compact AgroMetrics header, profile shortcut, three-item floating
bottom navigation, and responsive page layouts for Dashboard, Marketplace, My Farm and
Account. Authentication uses the shared produce-photo background and translucent glass
card. The email verification screen follows the five-box design and includes a five-minute
resend countdown backed by a new resend endpoint.
