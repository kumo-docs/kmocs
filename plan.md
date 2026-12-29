下面是整合后的 **Kumodocs v0.7.0 Release Requirements**。将产品需求、架构约束、兼容性、验收标准和实施步骤分开，避免把设计目标与具体实施任务混在一起。

# Kumodocs v0.7.0 — Agent-Oriented Documentation Architecture

## 1. Release Objective

Kumodocs v0.7.0 focuses on making documentation more accessible and context-efficient for AI agents while improving the organization and navigation experience for human readers.

The release introduces a distributed, metadata-driven documentation architecture with multi-root support, metadata-driven top navigation, and first-class Raw document delivery.

The primary objective is to reduce unnecessary context consumption by AI agents.

Agents should be able to discover documentation structure, identify relevant sections, and retrieve individual source documents without loading entire documentation trees or parsing rendered HTML.

Core principles:

- Discover structure before loading content.
- Organize documentation hierarchically.
- Keep configuration close to the documents it describes.
- Retrieve individual documents instead of entire documentation trees.
- Preserve original Markdown and MDX for agent consumption.
- Maintain backward compatibility with existing projects.

## 2. Multi-Root Documentation Architecture

Introduce independently discoverable documentation roots.

Examples:

- Summary
- Application
- API
- Guides
- Tutorials

Each root must have:

- Its own directory-level `meta.json`.
- An independent title and URL path.
- Its own documentation hierarchy.
- Its own navigation metadata.
- Independent configuration and customization.

Example:

```
docs/
├── summary/
│   ├── meta.json
│   └── index.mdx
├── application/
│   ├── meta.json
│   └── index.mdx
├── api/
│   ├── meta.json
│   └── index.mdx
└── guides/
    ├── meta.json
    └── index.mdx
```

The framework must automatically discover documentation roots without requiring centralized registration of every root.

## 3. Distributed Hierarchical Metadata

Introduce directory-level `meta.json` as the primary organization mechanism for new documentation projects.

The metadata model follows hierarchical ownership:

- Each directory manages its own metadata and immediate children.
- Parent directories compose their children into the documentation tree.
- Child directories can override inherited settings.
- Configuration remains close to the documents it describes.
- The framework automatically discovers and combines directory metadata.

Example:

```
docs/
└── application/
    ├── meta.json
    ├── index.mdx
    ├── installation/
    │   ├── meta.json
    │   └── index.mdx
    └── configuration/
        ├── meta.json
        └── index.mdx
```

Metadata must support:

- Titles and labels.
- Ordering.
- Visibility.
- Directory and document organization.
- Navigation settings.
- Automatic inclusion of discovered documents and directories.

### Automatic Inclusion

Provide an `autoInclude` setting.

- `true`: Automatically include eligible discovered documents and directories in navigation.
- `false`: Include only explicitly configured items.
- Explicitly configured ordering must be preserved.
- Child directories may override inherited behavior.

Document discovery and navigation inclusion must remain separate.

A discovered document excluded from navigation must still be eligible for registration and direct access through its document routes.

## 4. Metadata-Driven Top Navigation

The top navigation must be generated from documentation root metadata rather than requiring manual Sidebar references.

Example:

```
Summary | Application | API | Guides | GitHub
```

Root metadata should support:

- Navigation visibility.
- Navigation label.
- Navigation ordering.
- Root URL.
- Active root identification.

The current document determines the active navigation root.

Switching roots changes the active documentation section.

External links and special navigation items remain configurable through site-level configuration.

Navbar generation and Sidebar generation must be independent consumers of the documentation discovery system.

## 5. Sidebar Compatibility and Future Direction

**The existing Sidebar configuration system is not being redesigned in v0.7.0.**

Current projects must continue to work with existing configurations, including:

- `SidebarsConfig`
- `defaultSidebar`
- `docSidebar`

Requirements for v0.7.0:

- Preserve the existing Sidebar implementation.
- Do not require existing projects to migrate.
- Do not replace centralized Sidebar configuration in this release.
- Do not introduce breaking changes to existing Sidebar configurations.

### Future Direction

Distributed `meta.json` will become the preferred documentation organization model.

Future releases should progressively introduce metadata-driven Sidebar generation and gradually phase out centralized `SidebarsConfig`.

The long-term goal is for each directory to manage its own navigation structure, with the framework composing the complete documentation tree automatically.

This migration must be gradual and backward compatible.

## 6. Contextual Navigation Experience

The intended navigation experience follows the general interaction model of modern documentation platforms such as Fumadocs.

The top navigation selects the active documentation root. The Sidebar displays the corresponding documentation hierarchy.

The navigation architecture should support:

- Root-specific Sidebar content.
- Hierarchical categories.
- Category expansion and collapse.
- Metadata-controlled ordering and visibility.
- Appropriate sticky positioning.
- Independent Sidebar scrolling.
- A bottom-pinned final Sidebar item near the footer, where the layout permits.

The existing Sidebar compatibility boundary in Section 5 applies throughout v0.7.0.

## 7. Raw Document Delivery for AI Agents

Introduce first-class Raw document routes for retrieving original Markdown and MDX source.

Raw delivery must be independent of HTML rendering.

Requirements:

- Support `.md` and `.mdx`.
- Preserve original content, frontmatter, Markdown syntax, and MDX/JSX.
- Do not compile, transform, or render Raw documents.
- Use the same Document Registry and route mapping as HTML generation.
- Expose only registered and permitted documents.
- Never expose arbitrary filesystem paths.
- Sidebar visibility must not determine Raw document accessibility.

Example:

| URL                             | Response          |
| ------------------------------- | ----------------- |
| `/application/installation`     | Rendered HTML     |
| `/application/installation.mdx` | Original MDX      |
| `/application/guide.md`         | Original Markdown |

Support `GET` and `HEAD`, with appropriate handling for missing or disabled documents.

Use appropriate response headers:

```
Content-Type: text/markdown; charset=utf-8
X-Content-Type-Options: nosniff
```

## 8. Build-Time HTML and Raw Dual Output

The build process must generate both HTML and Raw artifacts for every eligible registered Markdown/MDX document.

This includes directory index documents.

Requirements:

- MDX documents generate rendered HTML and original MDX.
- Markdown documents generate rendered HTML and original Markdown.
- Directory `index.mdx` documents generate both `index.html` and `index.mdx`.
- Raw content must be copied without transformation.
- Preserve original document content and directory mapping.
- Copy only registered documents.
- Remove stale Raw artifacts when source documents are deleted.
- Prevent path traversal and accidental overwriting of unrelated build assets.
- Production Raw delivery must use build artifacts rather than depend on source directories.

Example source:

```
docs/
└── application/
    ├── index.mdx
    ├── installation.mdx
    └── configuration.mdx
```

Expected build output:

```
build/
└── application/
    ├── index.html
    ├── index.mdx
    ├── installation/
    │   ├── index.html
    │   └── index.mdx
    └── configuration/
        ├── index.html
        └── index.mdx
```

The public Raw URL and physical output location may be mapped independently through the Document Registry.

## 9. Document Registry

Introduce a unified Document Registry as the shared foundation for document discovery, routing, and build output.

The Registry must provide:

- Documentation root identification.
- Source document identification.
- Public URL resolution.
- Document format identification.
- Directory index resolution.
- Metadata association.
- Navigation inclusion and ordering.
- HTML output mapping.
- Raw output mapping.

HTML rendering and Raw delivery must consume the same Registry.

Do not implement separate filesystem discovery or independent route mapping for HTML and Raw.

## 10. AGENT.md and Agent Instructions

Agent instruction files must be handled as part of the Raw document architecture.

Requirements:

- Ensure eligible `AGENT.md` files are included in production build output.
- Preserve their original content.
- Make them available through the appropriate Raw delivery mechanism.
- Do not silently omit agent instruction files during builds.

Agent instructions and documentation must be independently discoverable and retrievable without requiring agents to load the entire documentation tree.

## 11. Agent Context Optimization

Context efficiency is a primary architectural requirement, not an incidental benefit.

Kumodocs should support incremental documentation discovery and retrieval.

An agent should be able to:

1. Discover available documentation roots.
2. Identify the relevant root.
3. Inspect its metadata.
4. Navigate to the relevant directory.
5. Retrieve only the required document.
6. Load additional documents only when necessary.

The architecture must avoid requiring agents to:

- Load a massive centralized Sidebar configuration.
- Load every documentation root.
- Retrieve entire documentation trees.
- Parse rendered HTML to obtain original documentation.
- Load unrelated documents to understand the structure of a relevant section.

Metadata describes structure and organization. Markdown/MDX files contain the actual documentation.

This separation allows agents to inspect a relatively small amount of metadata before retrieving relevant content.

**The goal is to minimize irrelevant context, not merely to make documentation accessible to AI agents.**

## 12. Default Project Template

The default project template must adopt the new metadata-driven organization model.

New projects generated through Kumodocs CLI or project initialization commands must use distributed `meta.json` rather than the existing centralized Sidebar configuration approach.

Requirements:

- Generate root-level `meta.json`.
- Generate directory-level `meta.json` where appropriate.
- Include multiple documentation roots.
- Demonstrate hierarchical directory organization.
- Demonstrate `autoInclude`.
- Demonstrate metadata-driven top navigation.
- Include directory index documents.
- Support HTML and Raw dual output.
- Include appropriate agent instruction examples.
- Work without requiring users to manually configure `SidebarsConfig`.

The generated template must demonstrate the intended architecture rather than merely provide a minimal configuration example.

Existing projects must remain compatible with their current Sidebar configurations.

Legacy Sidebar-based templates may remain available as an explicit compatibility option, but must not be the default.

**New projects adopt the new architecture by default; existing projects are not forced to migrate.**

## 13. Backward Compatibility

The release must avoid unnecessary breaking changes.

Requirements:

- Preserve existing Sidebar functionality.
- Keep existing Sidebar configurations operational.
- Do not require existing projects to adopt `meta.json`.
- Introduce multi-root metadata as a new organization capability.
- Clearly define coexistence between existing configuration and new metadata.
- Make distributed metadata the preferred approach for new projects.

Future Sidebar migration must be handled separately.

## 14. Acceptance Criteria

| Area | Acceptance Criteria |
| --- | --- |
| Multi-root | Multiple independently configured documentation roots coexist. |
| Root metadata | Each root owns its configuration. |
| Directory metadata | Directories manage their own children hierarchically. |
| Auto inclusion | `autoInclude` controls automatic navigation inclusion. |
| Discovery | Discovery is independent of navigation visibility. |
| Navbar | Top navigation is generated from root metadata. |
| External links | Site-level external navigation remains supported. |
| Sidebar compatibility | Existing Sidebar implementation remains unchanged. |
| Raw routes | Registered documents expose original Markdown/MDX. |
| Directory indexes | Index documents generate both HTML and Raw output. |
| Dual output | HTML and Raw artifacts are generated together. |
| Production | Raw delivery does not depend on source directories. |
| AGENT.md | Eligible agent instructions are included in Raw output. |
| Registry | HTML and Raw share document discovery and route mapping. |
| Context efficiency | Agents can discover and retrieve documents incrementally. |
| Default template | New projects use distributed metadata by default. |
| Compatibility | Existing Sidebar-based projects continue working. |

---

# Part II — Implementation Plan

The following is the implementation organization for v0.7.0. It is separate from the product and architecture requirements above.

## 15. Implementation Workstreams

### Workstream 1 — Document Discovery and Metadata

- Implement multi-root discovery.
- Implement root-level metadata.
- Implement hierarchical directory metadata.
- Implement metadata inheritance and overrides.
- Implement `autoInclude`.
- Separate document discovery from navigation inclusion.

### Workstream 2 — Document Registry and Routing

- Establish the shared Document Registry.
- Register source documents and directory indexes.
- Resolve public document URLs.
- Define HTML and Raw output mappings.
- Integrate Raw route resolution.

### Workstream 3 — Navbar

- Generate documentation navigation from root metadata.
- Support visibility and ordering.
- Determine the active root from the current document.
- Preserve site-level external navigation configuration.

### Workstream 4 — Raw Documents and Build Output

- Implement Raw Markdown/MDX delivery.
- Implement build-time Raw asset copying.
- Generate HTML and Raw outputs together.
- Include directory index documents.
- Include eligible `AGENT.md` files.
- Handle stale Raw artifacts and output path safety.

### Workstream 5 — Default Template

- Replace the default Sidebar-centered template with distributed metadata.
- Include multiple documentation roots.
- Include hierarchical metadata examples.
- Demonstrate automatic inclusion and Raw access.
- Update generated project documentation and CLI examples.

### Workstream 6 — Documentation UI

- Implement the contextual navigation experience within the existing Sidebar compatibility boundary.
- Improve sidebar layout and scrolling.
- Implement sticky and bottom-pinned layout behavior where applicable.

### Workstream 7 — Integration and Release

- Integrate all workstreams.
- Verify backward compatibility.
- Verify generated project behavior.
- Verify HTML and Raw build artifacts.
- Verify agent-oriented discovery and retrieval.
- Prepare v0.7.0 release documentation.

## 16. Implementation Constraints

- Do not redesign the existing Sidebar system in v0.7.0.
- Do not introduce a second independent document discovery mechanism.
- Do not duplicate HTML and Raw routing logic.
- Do not make production Raw delivery depend on source directories.
- Do not make new projects depend on centralized `SidebarsConfig`.
- Do not turn future Sidebar migration into a v0.7.0 release requirement.
- Avoid unnecessary abstractions and unrelated framework changes.

## 17. Release Definition

Kumodocs v0.7.0 establishes a metadata-driven, multi-root, agent-oriented documentation architecture.

New projects use distributed metadata by default. Existing projects retain their current Sidebar configuration. HTML and Raw documents share a unified discovery and routing foundation.

The defining capability is context-efficient documentation consumption: AI agents can discover the structure, select the relevant section, and retrieve only the source documents they need.

**v0.7.0 makes Kumodocs an agent-friendly documentation platform without forcing existing projects through a disruptive Sidebar migration.**

Separate requirements from implementation
