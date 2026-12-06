import type { FieldworkOption } from './types';

export const positioningOptions: FieldworkOption[] = [
  {
    "slug": "connected-platform",
    "name": "Connected platform",
    "angle": "The whole company: a modular data platform, managed services, and the engineering to fit them to your business.",
    "audience": "Technical leaders choosing how their teams will connect, use, and operate data.",
    "eyebrow": "Data platform tools & services",
    "headline": [
      "Connect your data.",
      "Put it to work."
    ],
    "lede": "We build tools to connect and analyze your data, from Orchard and VGI to custom integrations and DuckDB extensions.",
    "description": "Query Farm data platform tools and services connect databases, APIs, files, and custom code. Explore Orchard, VGI, managed hosting, and expert data engineering.",
    "primary": {
      "label": "Explore the platform",
      "href": "/products/"
    },
    "secondary": {
      "label": "Talk about your systems",
      "href": "/company/schedule/"
    },
    "caption": "Open foundations. Useful software. People who understand the details.",
    "theme": "rust",
    "composition": "split",
    "order": "products-first",
    "opening": {
      "title": "Choose how to get started.",
      "body": "Use our software, let us operate a connector, or work with our engineers on something new."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Explore data in Cupola or build SQL capabilities with VGI.",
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
        "body": "Commission integrations, native extensions, or production deployments built around your requirements.",
        "link": {
          "label": "Explore engineering services",
          "href": "/consulting/"
        }
      }
    ],
    "feature": {
      "kind": "platform",
      "eyebrow": "A connected set of capabilities",
      "title": "A connected set of tools.",
      "body": "Orchard connects sources. VGI makes your code queryable. Native extensions add capabilities inside DuckDB. Cupola gives people a workspace.",
      "points": [
        "Use existing sources and capabilities.",
        "Build with VGI or native extensions.",
        "Explore data in your browser."
      ],
      "link": {
        "label": "Meet the platform products",
        "href": "/products/"
      }
    },
    "closing": {
      "title": "What needs to work?",
      "body": "Tell us about your systems and the next thing you need them to do.",
      "link": {
        "label": "Start a conversation",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data platform tools",
      "data integration services",
      "managed data connectors",
      "Apache Arrow",
      "DuckDB engineering"
    ],
    "sources": [
      "src/data/products.ts",
      "src/pages/vision.astro",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/consulting.astro",
      "src/pages/products/grainlift/index.astro"
    ]
  },
  {
    "slug": "shared-data",
    "name": "Shared data",
    "angle": "Bring scattered business data into a query people can use, then make that connection available to the team.",
    "audience": "Data teams whose useful answers depend on several systems, files, and services.",
    "eyebrow": "Connect the data behind your work",
    "headline": [
      "Your data.",
      "More useful together."
    ],
    "lede": "Bring data from different systems together with Orchard connectors, Query Farm tools, and custom engineering for the connections your business needs.",
    "description": "Connect business applications, APIs, and files with Query Farm. Use Orchard data connectors, explore results in Cupola, or choose managed hosting and custom integration services.",
    "primary": {
      "label": "Find your data sources",
      "href": "/products/orchard/connectors/"
    },
    "secondary": {
      "label": "Explore the whole platform",
      "href": "/products/"
    },
    "caption": "Business applications, public data, and your own systems. A more useful conversation.",
    "theme": "olive",
    "composition": "editorial",
    "order": "products-first",
    "opening": {
      "title": "Bring the right data together.",
      "body": "Combine information from business applications, files, and internal systems to answer questions that cross those boundaries."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Browse Orchard for business applications, public datasets, documents, and models.",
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
        "body": "Our engineers build integrations for internal APIs, specialist libraries, and unusual sources.",
        "link": {
          "label": "Discuss an integration",
          "href": "/consulting/duckdb-integrations/"
        }
      }
    ],
    "feature": {
      "kind": "orchard",
      "eyebrow": "Orchard + Cupola",
      "title": "Ask across your systems.",
      "body": "Query Stripe invoices alongside a customer file, or GitHub releases beside project records. Orchard exposes the tables and functions each source supports.",
      "points": [
        "Inspect schemas and example queries.",
        "Try public data in the browser.",
        "Choose local, self-hosted, or supported managed deployment."
      ],
      "link": {
        "label": "Explore Orchard",
        "href": "/products/orchard/"
      }
    },
    "closing": {
      "title": "Which systems need to connect?",
      "body": "Bring us the question your team needs to answer.",
      "link": {
        "label": "Tell us what you need to connect",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data connectors",
      "query APIs with SQL",
      "business data integration",
      "managed connectors",
      "DuckDB connectors"
    ],
    "sources": [
      "src/content/blog/orchard-is-now-available.mdx",
      "src/pages/products/orchard/index.astro",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/products/cupola/index.astro",
      "src/pages/consulting/duckdb-integrations.astro"
    ]
  },
  {
    "slug": "data-products",
    "name": "Data products",
    "angle": "Turn existing datasets, models, and business logic into useful services for teams, applications, and customers.",
    "audience": "Product and engineering teams with valuable data or computation to make available to others.",
    "eyebrow": "Data products, built on open foundations",
    "headline": [
      "Make your data",
      "a useful product."
    ],
    "lede": "Turn datasets and business logic into useful services with Query Farm’s developer tools, Orchard connectors, and custom engineering.",
    "description": "Build data products and queryable services with Query Farm. Expose datasets, APIs, models, and business logic through VGI, explore ADBC with Grainlift, and get expert engineering.",
    "primary": {
      "label": "Explore VGI",
      "href": "/vgi/"
    },
    "secondary": {
      "label": "Discuss a data product",
      "href": "/company/schedule/"
    },
    "caption": "The data you know. The capability you built. More ways for people to use it.",
    "theme": "paper",
    "composition": "panorama",
    "order": "engineering-first",
    "opening": {
      "title": "Build on what makes your business valuable.",
      "body": "Expose a dataset, model, or library through an interface your teams, applications, or customers can use."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "VGI makes data and computation available as SQL tables and functions.",
        "link": {
          "label": "Explore VGI",
          "href": "/vgi/"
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
        "body": "Work with our engineers on integrations, native extensions, and production delivery.",
        "link": {
          "label": "Explore custom engineering",
          "href": "/consulting/"
        }
      }
    ],
    "feature": {
      "kind": "vgi",
      "eyebrow": "VGI · Vector Gateway Interface",
      "title": "Your code, available through SQL.",
      "body": "A VGI worker exposes data or computation to DuckDB and Haybarn. Your code handles the source; Apache Arrow carries the results.",
      "points": [
        "Wrap APIs, models, libraries, and business logic.",
        "Keep workers separate from the query engine.",
        "Explore Grainlift’s ADBC services in developer preview."
      ],
      "link": {
        "label": "See how to build a worker",
        "href": "/vgi/building-a-worker/"
      }
    },
    "closing": {
      "title": "What could your data become?",
      "body": "Bring us the capability and the people you want to reach.",
      "link": {
        "label": "Talk through your data product",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data product development",
      "data as a service",
      "SQL API integration",
      "ADBC services",
      "Apache Arrow integration"
    ],
    "sources": [
      "src/pages/vgi/index.astro",
      "src/pages/vgi/data-as-a-service.astro",
      "src/pages/products/grainlift/index.astro",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/consulting.astro"
    ]
  },
  {
    "slug": "start-anywhere",
    "name": "Start anywhere",
    "angle": "Adopt one useful capability now, with a clear path to shared operation and custom engineering as the need grows.",
    "audience": "Teams that need progress on a concrete problem before committing to a wider platform.",
    "eyebrow": "Useful tools. Room to build.",
    "headline": [
      "Start with",
      "what you need."
    ],
    "lede": "Start with an Orchard connector, a SQL capability, or a browser workspace. Add Query Farm’s tools and engineering expertise as your needs grow.",
    "description": "Start with a Query Farm connector, extension, or browser workspace. Add managed Orchard hosting and custom engineering as your data platform needs grow.",
    "primary": {
      "label": "Find your starting point",
      "href": "/products/"
    },
    "secondary": {
      "label": "Browse Orchard connectors",
      "href": "/products/orchard/connectors/"
    },
    "caption": "A useful first step. A considered path forward.",
    "theme": "rust",
    "composition": "editorial",
    "order": "service-first",
    "opening": {
      "title": "Make the first step useful.",
      "body": "Try a connector, add a SQL capability, or explore data in your browser. Build from a working result."
    },
    "paths": [
      {
        "kicker": "Software",
        "title": "Use the tools",
        "body": "Find a connector, an extension, or a browser workspace for today’s task.",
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
        "body": "Commission an integration, native extension, or deployment with a defined scope.",
        "link": {
          "label": "Explore engineering services",
          "href": "/consulting/"
        }
      }
    ],
    "feature": {
      "kind": "extensions",
      "eyebrow": "DuckDB extension expertise",
      "title": "Start with an existing capability.",
      "body": "Our native DuckDB extensions add database access, scripting, geospatial functions, and more. Use VGI when your capability belongs in a separate program.",
      "points": [
        "Explore documented functions and examples.",
        "Choose an extension or a VGI worker.",
        "Bring in our engineers when needed."
      ],
      "link": {
        "label": "Browse the extension catalog",
        "href": "/products/extensions/"
      }
    },
    "closing": {
      "title": "Find your next useful step.",
      "body": "Tell us what needs to work and where your team is getting stuck.",
      "link": {
        "label": "Talk with Query Farm",
        "href": "/company/schedule/"
      }
    },
    "seoTerms": [
      "data platform software",
      "DuckDB extensions",
      "data integration tools",
      "managed connector hosting",
      "custom data engineering"
    ],
    "sources": [
      "src/pages/company/about.astro",
      "src/data/products.ts",
      "src/pages/products/orchard/hosted/index.astro",
      "src/pages/products/cupola/index.astro",
      "src/pages/consulting.astro",
      "src/pages/products/extensions.astro"
    ]
  }
];
