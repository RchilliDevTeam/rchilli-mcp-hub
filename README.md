<div align="center">
  <img src="https://raw.githubusercontent.com/RchilliDevTeam/rchilli-mcp-hub/main/RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="280" />
  <h1>RChilli MCP</h1>
  <p><strong>HR Intelligence for AI Agents, Applications and Automation</strong></p>
  <p>34 MCP Tools &nbsp;|&nbsp; OAuth &nbsp;|&nbsp; Streamable HTTP</p>
  <p><strong>MCP Endpoint:</strong> <code>https://mcp.rchilli.ai/mcp</code></p>
</div>

## Overview

RChilli MCP connects AI assistants, automation platforms and developer applications to RChilli's recruitment and talent intelligence capabilities through the Model Context Protocol (MCP).

It provides a common interface for resume parsing, job description analysis, candidate matching, skills taxonomy, document processing and AI-powered recruitment workflows.

## Connection Details

| Configuration | Value |
| --- | --- |
| MCP endpoint | `https://mcp.rchilli.ai/mcp` |
| Transport | Streamable HTTP |
| MCP protocol version | `2025-11-25` |
| Authentication | OAuth Authorization Code with PKCE (S256), Client Credentials |
| Available tools | 34 |

## Key Capabilities

- **Resume and JD parsing:** Extract structured candidate and job information.
- **Search and matching:** Discover relevant candidates and evaluate candidate-to-job fit.
- **Skills intelligence:** Standardize skills, map job roles and identify skill gaps.
- **Recruitment AI agents:** Generate job descriptions, interview questions and learning recommendations.
- **Document processing:** Redact selected personal information, convert documents and apply resume templates.
- **Agent management:** Manage authorized RChilli AI agents and their settings.

## Authentication

RChilli MCP supports interactive MyAccount authentication through OAuth Authorization Code with PKCE (S256), and the Client Credentials grant for server-to-server integrations.

| Method | Intended use |
| --- | --- |
| MyAccount login | Interactive AI assistants and applications |
| Client ID and Client Secret | Backend services and automated workflows |
| Access Token | Applications with an existing valid bearer token |

Authentication setup, token refresh and session lifetime depend on the client implementation and server configuration. Use a valid RChilli account with appropriate access and available credits where applicable.

OAuth discovery: [Authorization server metadata](https://mcp.rchilli.ai/.well-known/oauth-authorization-server).

## Developer SDK and Packages

| Package | Purpose | Status |
| --- | --- | --- |
| `rchilli-mcp` | Universal JavaScript and TypeScript SDK for Node.js 24+ | Pre-release |
| [`n8n-nodes-rchilli`](https://www.npmjs.com/package/n8n-nodes-rchilli) | Dedicated n8n community node | Published on npm |
| `@rchillidevteam/openclaw-rchilli-mcp` | Dedicated OpenClaw plugin | See integration guide |

The universal SDK supports dynamic tool discovery, schema retrieval, tool execution, session management and multiple authentication methods.

See the [RChilli MCP SDK documentation](./packages/rchilli-mcp/README.md) for installation and usage. The SDK is currently available for internal testing and is not yet publicly released on npm.

## Platform Integrations

Use the appropriate setup guide for your platform. Direct MCP connections require compatible transport and authentication support.

| Platform | Integration guide |
| --- | --- |
| Claude | [Setup guide](./platforms/claude/README.md) |
| Cursor | [Setup guide](./platforms/cursor/README.md) |
| Google Gemini | [Setup guide](./platforms/gemini/README.md) |
| GitHub Copilot | [Setup guide](./platforms/github-copilot/README.md) |
| Make | [Setup guide](./platforms/make/README.md) |
| MCP Registry | [Setup guide](./platforms/mcp-registry/README.md) |
| Microsoft Copilot | [Setup guide](./platforms/microsoft-copilot/README.md) |
| Muse AI | [Setup guide](./platforms/museai/README.md) |
| n8n | [Setup guide](./platforms/n8n/README.md) |
| OpenAI | [Setup guide](./platforms/openai/README.md) |
| OpenClaw | [Setup guide](./platforms/openclaw/README.md) |
| Smithery | [Server listing](https://smithery.ai/servers/dev-ko1g/rchilli) |

An integration guide does not imply marketplace approval or availability for every account or platform version.

## Available MCP Tools

### Resume and Job Description Parsing (3)

| Tool | Description |
| --- | --- |
| `extract_resume_data` | Extract structured candidate information from resumes. |
| `extract_resume_data_from_url` | Parse a resume from a supported document URL. |
| `extract_job_data` | Extract structured requirements from job descriptions. |

### Skills and Job Taxonomy (4)

| Tool | Description |
| --- | --- |
| `lookup_skill` | Retrieve standardized skill information. |
| `lookup_job_profile` | Retrieve standardized job profile information. |
| `autocomplete_skill` | Suggest skills from partial input. |
| `autocomplete_job_profile` | Suggest job profiles from partial input. |

### Document Processing and Utilities (7)

| Tool | Description |
| --- | --- |
| `redact_resume` | Redact selected personal information for anonymized review. |
| `reformat_resume_with_template` | Reformat resumes using supported templates. |
| `convert_document_format` | Convert documents between supported formats. |
| `tag_entities` | Identify and tag HR-related entities in text. |
| `extract_contacts` | Extract structured contact information. |
| `geolocate` | Resolve location information into structured geographic data. |
| `classify_job_zone` | Classify job profiles using O*NET Job Zones. |

### Search and Matching (5)

| Tool | Description |
| --- | --- |
| `score_resume_against_jd` | Evaluate a candidate resume against a job description. |
| `score_jd_against_resume` | Evaluate job requirements against a candidate resume. |
| `find_matches_in_index` | Find relevant matches in indexed documents. |
| `search_indexed_documents` | Search previously indexed documents. |
| `index_document` | Add documents to the Search & Match index. |

### Recruitment and Talent Intelligence Agents (14)

| Tool | Description |
| --- | --- |
| `analyze_hr_call` | Analyze recruiting conversations and identify insights and action items. |
| `match_end_to_end` | Perform end-to-end candidate and job matching. |
| `map_job_to_skills` | Generate relevant skills and skill priorities for a job title. |
| `generate_jd` | Generate job descriptions from role requirements. |
| `generate_interview_questions` | Generate role-relevant interview questions. |
| `analyze_skill_gap` | Identify skill gaps against target role requirements. |
| `recommend_learning_path` | Recommend learning paths based on development needs. |
| `detect_bias` | Identify potentially biased language or criteria. |
| `normalize_candidate_data` | Standardize candidate information. |
| `screen_application_batch` | Analyze candidate applications to support screening. |
| `detect_resume_suspicion` | Flag potentially suspicious resume claims or inconsistencies. |
| `normalize_hr_data_with_lov` | Map HR data to configured List of Values (LoV) entries. |
| `skill_mapping` | Extract and normalize candidate skills. |
| `analyze_skill_adjacency` | Identify related skills and potential development opportunities. |

### Agent Management (1)

| Tool | Description |
| --- | --- |
| `manage_rchilli_agents` | List, enable, disable and configure authorized RChilli AI agents. |

Tool availability, parameters and supported document formats may depend on account permissions and server capabilities. Discover the current tool catalog and input schemas using `tools/list` before executing tools.

## Response and Error Handling

RChilli MCP uses JSON-RPC 2.0 over Streamable HTTP, with JSON or Server-Sent Events responses.

Tool results may contain `content`, `structuredContent` and `isError`. Business response schemas vary by tool. Clients should inspect both protocol-level errors and tool-specific success or failure indicators.

Do not automatically replay operations that modify data or agent settings. Review operation-specific requirements before retrying failed requests.

## Security and Responsible Use

- Communication with the MCP endpoint uses HTTPS.
- Keep access tokens and client credentials out of source code, logs and public repositories.
- Use authorized accounts and submit only candidate data you are permitted to process.
- Review data retention and processing terms for the applicable RChilli service.
- Obtain appropriate authorization before indexing documents or modifying agent settings.
- Use AI-generated recruitment insights to support human review, not as guarantees of accuracy, fairness or regulatory compliance.

Report vulnerabilities according to the [Security Policy](./SECURITY.md).

## Resources and Support

| Resource | Link |
| --- | --- |
| RChilli website | [rchilli.com](https://www.rchilli.com) |
| MyAccount | [Sign up or log in](https://myaccount.rchilli.com/account/login) |
| Documentation | [RChilli Knowledge Center](https://docs.rchilli.com/kc/index.html) |
| Plans and pricing | [Subscription and cost](https://docs.rchilli.com/kc/Plan_Subscription_and_cost) |
| Help desk | [RChilli Support](https://help.rchilli.com/hc/en-us) |
| Support email | support@rchilli.com |
| Security email | it@rchilli.com |

## License

See the repository [LICENSE](./LICENSE) and applicable package-specific licensing terms.

---

<div align="center">
  <sub>RChilli Inc. &nbsp;·&nbsp; <a href="https://www.rchilli.com">rchilli.com</a> &nbsp;·&nbsp; <a href="https://mcp.rchilli.ai">mcp.rchilli.ai</a></sub>
</div>
