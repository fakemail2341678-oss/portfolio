# Auth and RBAC

Better Auth signs users in; roles are sets of permissions edited in the admin's matrix. Every protected server function runs `requirePermission("<resource>:<action>")` first, then `withServices`; a route adds `assertRoutePermission` in `beforeLoad`. The products have their own guards (`require<Product>User`, `with<Product>Services`) and services that resolve access before they read or write. Read `docs/guides/rbac.md`.
