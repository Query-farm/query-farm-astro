import type { FieldworkOption } from './types';

export const commercialOptions: FieldworkOption[] = [
  {
    "slug": "connectivity-first",
    "name": "Within reach",
    "angle": "Connect the systems people already depend on, then make room for new capabilities.",
    "audience": "Data teams bringing business systems, external services and their own code into analysis.",
    "eyebrow": "Query Farm · Software, connections & expertise",
    "headline": [
      "Put your systems",
      "to work together."
    ],
    "lede": "Connect business applications, databases, and your own code with Orchard, VGI, and expert engineering from Query Farm.",
    "description": "Connect APIs, business systems and custom code with Query Farm. Explore Orchard connectors, managed hosting, VGI, Arrow data services and expert engineering.",
    "primary": {
      "label": "Explore the platform",
      "href": "/products/"
    },
    "secondary": {
      "label": "Find a connector",
      "href": "/products/orchard/connectors/"
    },
    "caption": "From the systems you depend on to the questions you want to ask.",
    "theme": "rust",
    "composition": "split",
    "order": "products-first",
    "opening": {
      "title": "Start with the connection you need.",
      "body": "Your next useful source could be an application, a document, or a library your team already maintains."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Explore Orchard connectors for business applications, public data, documents, and models.",
        "link": {
          "label": "Browse Orchard",
          "href": "/products/orchard/connectors/"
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
        "body": "We build VGI integrations and native extensions for requirements existing tools cannot meet.",
        "link": {
          "label": "Discuss an integration",
          "href": "/company/schedule/"
        }
      }
    ],
    "feature": {
      "kind": "orchard",
      "eyebrow": "A useful place to begin",
      "title": "Bring more sources into your queries.",
      "body": "Orchard connectors expose services, datasets, and libraries as SQL tables or functions. Inspect the interface and choose where to run it.",
      "points": [
        "Search connectors and inspect their schemas.",
        "Follow setup instructions and worked examples.",
        "Run locally, self-host, or choose supported hosting."
      ],
      "link": {
        "label": "Find your next connection",
        "href": "/products/orchard/connectors/"
      }
    },
    "closing": {
      "title": "What would you like to connect?",
      "body": "Tell us which systems you use and what you want to do with them.",
      "link": {
        "label": "Talk with Query Farm",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data integration platform",
      "API connectors",
      "Orchard connectors",
      "VGI",
      "DuckDB integrations",
      "Apache Arrow"
    ],
    "sources": [
      "src/data/products.ts",
      "src/components/orchard/landing/landing-data.ts",
      "src/components/orchard/landing/HostingDiagram.astro",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/products/cupola/index.astro",
      "src/pages/consulting.astro"
    ]
  },
  {
    "slug": "managed-platform",
    "name": "In good hands",
    "angle": "Present Orchard, the wider platform, and expert services as one company offering.",
    "audience": "Team leads who want shared data capabilities with clear operational ownership.",
    "eyebrow": "Query Farm · Products with people behind them",
    "headline": [
      "Data software.",
      "People behind it."
    ],
    "lede": "Query Farm combines Orchard, data tools, and engineering expertise. Choose ready-made capabilities or work with us on what your team needs.",
    "description": "Query Farm combines data software, managed Orchard hosting and engineering services. Connect systems, share access and build the capabilities your team needs.",
    "primary": {
      "label": "Explore Orchard",
      "href": "/products/orchard/"
    },
    "secondary": {
      "label": "Meet the products",
      "href": "/products/"
    },
    "caption": "Useful tools, shared access and a team that knows how they are built.",
    "theme": "olive",
    "composition": "editorial",
    "order": "service-first",
    "opening": {
      "title": "Use it. Share it. Make it yours.",
      "body": "Start with a working tool, then choose managed operation or engineering help as your team’s requirements grow."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Connect sources, add SQL capabilities, and explore data in a browser.",
        "link": {
          "label": "Explore products",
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
        "body": "Commission integrations, native extensions, production deployments, or a Cupola workspace for your team.",
        "link": {
          "label": "Discuss your requirements",
          "href": "/company/schedule/"
        }
      }
    ],
    "feature": {
      "kind": "hosting",
      "eyebrow": "Managed Orchard",
      "title": "Shared access. Operations included.",
      "body": "Hosted Orchard runs supported connectors for your organization. We provision the infrastructure; your team manages access and versions in the Console.",
      "points": [
        "Individual sign-in for team members.",
        "Monitoring, logs, and deployment controls.",
        "Review the price before you deploy."
      ],
      "link": {
        "label": "See how hosted Orchard works",
        "href": "/products/orchard/hosted/"
      }
    },
    "closing": {
      "title": "What does your team need?",
      "body": "We can help you choose the software, hosting, and engineering that fit.",
      "link": {
        "label": "Plan it with us",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "managed data connectors",
      "Orchard hosting",
      "data platform services",
      "VGI connectors",
      "Cupola enterprise",
      "DuckDB production readiness"
    ],
    "sources": [
      "src/data/products.ts",
      "src/pages/products/orchard/hosted/index.astro",
      "src/lib/orchard/hostable.ts",
      "src/pages/legal/orchard-terms.astro",
      "src/pages/products/cupola/index.astro",
      "src/pages/products/haybarn/index.astro",
      "src/pages/consulting.astro"
    ]
  },
  {
    "slug": "existing-systems",
    "name": "Built on your work",
    "angle": "Make existing data, applications and business logic useful in more places.",
    "audience": "Engineering and data teams extending a working stack with reusable capabilities.",
    "eyebrow": "Query Farm · More from your data & code",
    "headline": [
      "Build on what",
      "you already have."
    ],
    "lede": "Use your data and code in more places. Orchard connectors, Query Farm tools, and custom engineering work alongside your existing systems.",
    "description": "Get more from existing data and code with Query Farm connectors, VGI workers, Arrow data services, SQL extensions, managed hosting and custom engineering.",
    "primary": {
      "label": "Discover the platform",
      "href": "/products/"
    },
    "secondary": {
      "label": "Bring us your use case",
      "href": "/company/schedule/"
    },
    "caption": "Keep the knowledge in your systems. Give it more places to work.",
    "theme": "paper",
    "composition": "panorama",
    "order": "engineering-first",
    "opening": {
      "title": "Put existing work to new use.",
      "body": "Turn a library into a SQL function, expose a database to applications, or give your team a browser workspace."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Find an Orchard connector, install an extension, or explore data with Cupola.",
        "link": {
          "label": "Find the right product",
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
        "body": "We build VGI workers and native DuckDB extensions in your repository.",
        "link": {
          "label": "Discuss a custom build",
          "href": "/company/schedule/"
        }
      }
    ],
    "feature": {
      "kind": "platform",
      "eyebrow": "Built around useful interfaces",
      "title": "Give your code a new interface.",
      "body": "VGI makes services queryable. Grainlift provides ADBC services in developer preview. Cupola gives people a browser workspace for exploring data.",
      "points": [
        "Expose your code through VGI.",
        "Explore Grainlift’s separate ADBC interface.",
        "Brand and self-host a Cupola workspace."
      ],
      "link": {
        "label": "Explore the platform components",
        "href": "/products/"
      }
    },
    "closing": {
      "title": "What could your systems do next?",
      "body": "Bring us the API, library, or workflow you want to improve.",
      "link": {
        "label": "Start a conversation",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data integration software",
      "custom data services",
      "VGI workers",
      "ADBC services",
      "DuckDB extensions",
      "Apache Arrow platform"
    ],
    "sources": [
      "src/data/products.ts",
      "src/pages/products/grainlift/index.astro",
      "src/pages/products/cupola/index.astro",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/consulting.astro"
    ]
  }
];
