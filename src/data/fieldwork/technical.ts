import type { FieldworkOption } from './types';

export const technicalOptions: FieldworkOption[] = [
  {
    "slug": "build-capability",
    "name": "Build capability",
    "angle": "Useful software to start with, approachable tools to extend it, and deep engineering when the problem demands it.",
    "audience": "Engineering leaders and developers adding data capabilities to an application or internal system.",
    "eyebrow": "Data software. Built to do more.",
    "headline": [
      "Help your software",
      "do more."
    ],
    "lede": "Use Query Farm’s tools and Orchard connectors, build SQL capabilities with VGI, or commission a custom DuckDB extension.",
    "description": "Build data capabilities with Query Farm: DuckDB extensions, Orchard connectors, VGI worker SDKs, and custom integration and native extension engineering.",
    "primary": {
      "label": "Explore our software",
      "href": "/products/"
    },
    "secondary": {
      "label": "Discuss your project",
      "href": "/company/schedule/"
    },
    "caption": "Tools you can use today. Engineering for what comes next.",
    "theme": "rust",
    "composition": "split",
    "order": "engineering-first",
    "opening": {
      "title": "Find the right way to extend it.",
      "body": "Use an existing connector, expose code through VGI, or add capabilities inside DuckDB with a native extension."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Explore native extensions for database access, geospatial analysis, scripting, and more.",
        "link": {
          "label": "Browse extensions",
          "href": "/products/extensions/"
        }
      },
      {
        "kicker": "Orchard",
        "title": "Connect with Orchard",
        "body": "Bring business apps, files, and models into your queries.",
        "link": {
          "label": "Explore Orchard",
          "href": "/products/orchard/"
        }
      },
      {
        "kicker": "Custom engineering",
        "title": "Build with us",
        "body": "Our engineers develop VGI integrations, native extensions, and production deployments.",
        "link": {
          "label": "Explore engineering services",
          "href": "/consulting/"
        }
      }
    ],
    "feature": {
      "kind": "vgi",
      "eyebrow": "A practical way to extend your system",
      "title": "Your code, connected through VGI.",
      "body": "A VGI worker exposes functions and tables to DuckDB. Develop it separately, using your preferred supported language and libraries.",
      "points": [
        "Expose APIs, models, and application logic.",
        "Exchange typed results through Apache Arrow.",
        "Use native extensions for engine-level capabilities."
      ],
      "link": {
        "label": "See how VGI works",
        "href": "/vgi/architecture/"
      }
    },
    "closing": {
      "title": "What should your software do next?",
      "body": "Bring us the missing capability and the constraints it needs to work within.",
      "link": {
        "label": "Talk through your project",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "DuckDB extension development",
      "DuckDB consulting",
      "custom data integrations",
      "VGI workers",
      "SQL functions in Python",
      "DuckDB API connectors"
    ],
    "sources": [
      "src/data/products.ts:17",
      "src/data/extensions.ts:73",
      "src/content/docs/vgi/docs/concepts/index.mdx:39",
      "src/lib/vgi-docs.ts:57",
      "src/pages/vgi/architecture.astro:424",
      "src/pages/consulting.astro"
    ]
  },
  {
    "slug": "open-foundations",
    "name": "Open foundations",
    "angle": "Useful interfaces and deployment choices connect a coherent software portfolio without requiring one operating model.",
    "audience": "Platform teams choosing how to connect, deploy, and operate data software.",
    "eyebrow": "Data software, on your terms",
    "headline": [
      "Connect your systems.",
      "Keep control."
    ],
    "lede": "Query Farm builds data tools on open interfaces. Connect through Orchard, build with VGI, and choose the deployment approach that fits.",
    "description": "Connect and operate data systems with Query Farm: Apache Arrow interfaces, DuckDB extensions, Orchard connectors, VGI workers, and deployment and engineering services.",
    "primary": {
      "label": "Explore the platform",
      "href": "/products/"
    },
    "secondary": {
      "label": "See deployment choices",
      "href": "/products/orchard/#run-anywhere"
    },
    "caption": "Familiar interfaces. Deliberate choices about where the work runs.",
    "theme": "olive",
    "composition": "panorama",
    "order": "products-first",
    "opening": {
      "title": "Keep the important choices in your hands.",
      "body": "Use existing interfaces, choose where connectors run, and bring in our engineers for the connections your system needs."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Connect databases, services, and your own code through Arrow-based tools.",
        "link": {
          "label": "Explore our software",
          "href": "/products/"
        }
      },
      {
        "kicker": "Orchard",
        "title": "Connect with Orchard",
        "body": "Bring business apps, files, and models into your queries.",
        "link": {
          "label": "Explore Orchard",
          "href": "/products/orchard/"
        }
      },
      {
        "kicker": "Custom engineering",
        "title": "Build with us",
        "body": "Work with us on integrations, native extensions, and controlled production deployments.",
        "link": {
          "label": "Discuss your architecture",
          "href": "/company/schedule/"
        }
      }
    ],
    "feature": {
      "kind": "platform",
      "eyebrow": "A shared foundation, several useful paths",
      "title": "Useful interfaces. Deliberate choices.",
      "body": "Airport connects Arrow Flight services. ADBC Scanner reads through database drivers. VGI makes your code queryable. Grainlift’s ADBC services are in developer preview.",
      "points": [
        "Use existing drivers and Flight services.",
        "Build SQL capabilities with VGI.",
        "Choose local, self-hosted, or supported managed connectors."
      ],
      "link": {
        "label": "Explore the software collection",
        "href": "/products/"
      }
    },
    "closing": {
      "title": "Build around the way you work.",
      "body": "Tell us what needs to connect and how your team deploys software.",
      "link": {
        "label": "Discuss your architecture",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "Apache Arrow integration",
      "DuckDB ADBC",
      "Arrow Flight DuckDB",
      "self-hosted data connectors",
      "DuckDB distribution",
      "data platform engineering"
    ],
    "sources": [
      "src/data/products.ts:17",
      "src/components/orchard/landing/HostingChoices.astro:8",
      "src/data/extensions/airport/augment/metadata.json:5",
      "src/data/extensions/adbc_scanner/augment/metadata.json:50",
      "src/pages/products/haybarn/index.astro:67",
      "src/pages/products/haybarn/compatibility.astro:69",
      "src/pages/products/grainlift/index.astro:127"
    ]
  },
  {
    "slug": "people-and-agents",
    "name": "People and agents",
    "angle": "Make data and application capabilities discoverable and useful to analysts, software, and coding agents.",
    "audience": "Teams connecting analytical work, application development, and practical agent-assisted integration.",
    "eyebrow": "Useful data, within reach",
    "headline": [
      "Data for people,",
      "apps, and agents."
    ],
    "lede": "Connect people, applications, and agents to data with Orchard, VGI, and Query Farm’s tools. Our engineers help build what’s missing.",
    "description": "Give teams, applications, and coding agents useful data access with Query Farm: Orchard connectors, VGI worker SDKs, DuckDB extensions, and the Cupola browser workspace.",
    "primary": {
      "label": "Explore our software",
      "href": "/products/"
    },
    "secondary": {
      "label": "Build with a coding agent",
      "href": "/vgi/build-with-an-agent/"
    },
    "caption": "From a discoverable source to a useful answer—and code you can keep.",
    "theme": "paper",
    "composition": "editorial",
    "order": "products-first",
    "opening": {
      "title": "Give each user a useful way in.",
      "body": "Explore data in Cupola, query connected sources, or use a coding agent to build and test a VGI integration."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Cupola brings SQL, pivots, charts, and an AI analyst to your browser.",
        "link": {
          "label": "Explore Cupola",
          "href": "/products/cupola/"
        }
      },
      {
        "kicker": "Orchard",
        "title": "Connect with Orchard",
        "body": "Bring business apps, files, and models into your queries.",
        "link": {
          "label": "Explore Orchard",
          "href": "/products/orchard/"
        }
      },
      {
        "kicker": "Custom engineering",
        "title": "Build with us",
        "body": "Our engineers build VGI workers and native extensions around your requirements.",
        "link": {
          "label": "Discuss your project",
          "href": "/company/schedule/"
        }
      }
    ],
    "feature": {
      "kind": "vgi",
      "eyebrow": "An inspectable example",
      "title": "An agent builds. A query proves.",
      "body": "Our worked example turns GitHub releases into a VGI table and joins it to project records. Inspect the source, tests, and results.",
      "points": [
        "Build with the VGI worker skill.",
        "Test real API behavior and errors.",
        "Run the worker independently of the coding agent."
      ],
      "link": {
        "label": "Read the integration walkthrough",
        "href": "/blog/build-vgi-workers-with-coding-agents/"
      }
    },
    "closing": {
      "title": "Who needs to use your data?",
      "body": "Tell us what your team, applications, or agents need to do next.",
      "link": {
        "label": "Talk with Query Farm",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "DuckDB coding agent",
      "build API integrations with AI",
      "VGI worker SDK",
      "browser SQL workspace",
      "DuckDB API connectors",
      "custom data integration"
    ],
    "sources": [
      "src/pages/products/cupola/index.astro:71",
      "src/data/cupola.ts:14",
      "src/pages/products/orchard/index.astro:16",
      "src/content/docs/vgi/docs/concepts/index.mdx:39",
      "src/content/blog/build-vgi-workers-with-coding-agents.mdx:22",
      "src/content/blog/build-vgi-workers-with-coding-agents.mdx:54",
      "src/pages/vgi/build-with-an-agent.astro"
    ]
  }
];
