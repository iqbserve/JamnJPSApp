## Web App project

Embedded web frontend project for the Jamn Personal Server App.

The project generates the web application into a separate folder (http). By default this folder is assembled into the executable JAR root.

### The WebApp TypeScript declarations

The Maven `package` phase creates `jaman-jpswebapp-<version>-types.zip` as an
attached artifact (`iqb.jps:jaman-jpswebapp:zip:types:<version>`). It contains
generated web-app declarations and the handwritten `src/types` declarations,
with no JavaScript. Match its version to the target JPSApp release.

The identical ZIP is embedded in the web-app JAR and executable JPSApp JAR at
`META-INF/jpsapp/web-app-types.zip`. 

For offline use, extract that entry from the executable JAR and unpack it. 
A TypeScript consumer can then map (e.g. `app/*` to `app/*`) relative to the unpacked ZIP.
