## RChilli MCP Hub
Connect OpenClaw to RChilli's AI-powered recruitment and HR intelligence tools through secure OAuth 2.0 authentication and the Model Context Protocol (MCP).

RChilli MCP Hub enables OpenClaw agents to access recruitment automation, resume parsing, job description analysis, candidate matching, skill intelligence, document processing, and HR data normalization capabilities through a centralized MCP integration.

## Listing details

| Field | Value |
|---|---|
| **Plugin name** | RChilli MCP Hub |
| **Package** | `@rchillidevteam/openclaw-rchilli-mcp` |
| **Plugin ID** | `rchilli-mcp-hub` |
| **Category** | Documents & Files |
| **One-line description** | Connect OpenClaw agents to RChilli's HR intelligence platform through a secure, OAuth-enabled MCP integration. |
| **MCP endpoint** | `https://mcp.rchilli.ai/mcp` (Streamable HTTP, OAuth) |
| **License** | MIT |
| **Homepage** | https://www.rchilli.com |

## Installation and authentication

**Install from ClawHub:**

```bash
openclaw plugins install clawhub:@rchillidevteam/openclaw-rchilli-mcp
```

**Or install from npm (OpenClaw 2026.10.5+):**

```bash
openclaw plugins install npm:@rchillidevteam/openclaw-rchilli-mcp
```

The install applies while the Gateway is running; no restart needed.

### Sign-in steps

1. Open the OpenClaw Control UI.
2. Go to **Settings > Plugins > RChilli MCP Hub**.
3. Under **Accounts**, choose **Sign in**.
4. Sign in to the RChilli account in the browser and choose **Allow**.
5. The plugin page shows **Connected** once authorization is saved.

The plugin signs in as "OpenClaw (RChilli plugin)" using a client metadata document hosted at `mcp.rchilli.ai`, so RChilli's approval page shows the request coming from `mcp.rchilli.ai`.

Sign-in needs the Control UI on the Gateway's own address (local loopback, its HTTPS address, or its Tailscale address).

## Key features

- **Resume and CV data extraction:** Extract structured candidate data (contact details, experience, education, skills) from a resume file or URL.
- **Job description data extraction:** Extract titles, required skills, experience, and salary data from a JD.
- **Candidate matching and screening:** Score a candidate against a job, screen applications in bulk, and flag suspicious resumes.
- **Skills intelligence:** Map skills to a standard taxonomy, find skill gaps and adjacent skills, and recommend learning paths.
- **Recruitment content:** Generate job descriptions and interview questions.
- **Bias detection:** Find potentially biased or non-inclusive hiring language in a JD or other text.
- **HR data normalization:** Standardize candidate and HR data against taxonomies and a customer's own Lists of Values (LOV).
- **HR call analysis:** Analyze plain-text HR and recruitment call transcripts to identify discussion points, candidate intent, and follow-up actions.
- **Document and entity utilities:** Extract contacts, tag entities, geolocate, classify job zones, and index documents for search.

## Tools

| Area | Tools |
|---|---|
| **Extract** | `extract_resume_data`, `extract_resume_data_from_url`, `extract_job_data`, `extract_contacts`, `tag_entities`, `geolocate` |
| **Match and screen** | `score_jd_against_resume`, `match_end_to_end`, `screen_application_batch`, `detect_resume_suspicion`, `detect_bias` |
| **Skills intelligence** | `skill_mapping`, `map_job_to_skills`, `analyze_skill_gap`, `analyze_skill_adjacency`, `recommend_learning_path`, `classify_job_zone` |
| **Recruitment content** | `generate_jd`, `generate_interview_questions` |
| **HR data** | `normalize_candidate_data`, `normalize_hr_data_with_lov`, `index_document`, `analyze_hr_call` |

Tool availability depends on the authenticated RChilli account's permissions and enabled services.

### Example requests

Users can enter the following requests once the plugin is installed:

- Extract the candidate's details from this resume.
- Compare this resume against this job description and score the fit.
- Rank these 20 resumes for the Senior Java Developer role.
- What skills is this candidate missing for a Data Engineer role?
- Generate interview questions for this candidate.
- Check this job description for biased language.
- Normalize these candidate records to our HR values.
- Analyze this HR call transcript and identify the key action items.

## Requirements

- OpenClaw with plugin MCP server support (2026.5.27 or newer).
- An RChilli account with access to the RChilli MCP service.
- The required permissions in that RChilli account for the data being parsed or matched.

## Security and data privacy

Every tool call, including resume and job description content sent through it, goes to `mcp.rchilli.ai` (RChilli).

Resumes and recruitment documents may contain personal or confidential information. Users should process only documents they are authorized to access and follow applicable organizational data privacy policies.

RChilli MCP Hub uses OAuth 2.0 authentication, and access to tools depends on the authenticated user's RChilli account permissions.

## Build and publish

Run the following commands from the RChilli MCP Hub plugin project directory.

**Install dependencies:**

```bash
npm install
```

**Build the plugin:**

```bash
npm run build
```

**Validate the package:**

```bash
clawhub package validate .
```

**Preview publishing without uploading:**

```bash
clawhub package publish . --family code-plugin --dry-run
```

**Publish to ClawHub:**

```bash
clawhub package publish . --family code-plugin
```

The build command requires a `build` script in `package.json`. Complete validation and the dry run before publishing the package.

## Support and links

- **Official website:** https://www.rchilli.com
- **Support:** https://www.rchilli.com/contactus
- **MCP server:** https://mcp.rchilli.ai/mcp
- **Privacy policy:** https://www.rchilli.com/privacy-policy
- **Terms and conditions:** https://www.rchilli.com/terms-conditions
- **GitHub repository:** https://github.com/RchilliDevTeam/rchilli-mcp-hub

---

**Publication note:** Confirm that the minimum supported OpenClaw version, npm package compatibility, live tool inventory, and build/publish commands match the released plugin before submitting the final listing.
