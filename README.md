# Terraware Web

This is the front end web app for the [Terraware](https://terraware.io/) application
from [Terraformation](https://terraformation.com/).

Terraware Web is the front end for the Terraware platform. It supports seed bank inventory and processing, nursery
management, planting sites and observations, and the Accelerator program (deliverables, modules, and variables), along
with funder-facing views.

## About this open-source project

If you're not a Terraformation employee, thanks for checking this repo out!

We're offering this project as Apache-licensed open source in the interest of sharing our technology with the world and
being transparent about our work. Our mission is to accelerate global native forest restoration, and we believe we'll
get there faster by sharing what we do.

For the moment, we're not asking for code contributions from the community. (Check
our [careers page](https://www.terraformation.com/about/careers) if you're itching to work on this code!)

You may see references to some private repositories in the documentation. We're working toward opening more of our code,
but not everything is ready yet.

## Requirements

- Node.js 26 (use `nvm install` to install and select the version pinned in `.nvmrc`)
- Corepack (run `npm install --global corepack@"$(cat .corepack-version)"` and `corepack enable yarn` after selecting Node.js).
  Corepack downloads the Yarn version pinned in `package.json`.
  If you installed Yarn 1 globally, run `npm uninstall --global yarn` before installing Corepack.
- Docker Desktop version `4.32.0` or later

## How to Run the App in Development Mode

1. Copy `.env.sample` from the root directory of this repo to the same directory, with the filename `.env`. See
   `.env.sample` for the full list of supported variables and inline comments.
   1. If you work for Terraformation and are using the existing Keycloak setup, refer to the secrets in the "Onboarding
      Plan for Frontend WebApp Developers" Confluence page.
2. Login to Docker hub:

   ```shell
   docker login
   ```

3. Install dependencies:

   ```shell
   yarn
   ```

   Yarn uses Plug'n'Play, so there's no `node_modules` directory. In VS Code, install the recommended extensions and
   choose "Use Workspace Version" when prompted to pick a TypeScript version. JetBrains IDEs support Plug'n'Play
   without extra setup.

4. Start the app:

   ```shell
   yarn docker:start  # Run the server code
   yarn start         # Run the front-end code
   ```

5. Login. If you configured your environment variables correctly then you'll be taken to a Keycloak login page.
   Alternatively, navigate directly to the following URL to start the login flow:

   ```
   http://localhost:8080/api/v1/login?redirect=http://localhost:3000/
   ```

6. Stop the app:

   ```shell
   yarn docker:stop
   # Then stop the process running the frontend
   ```

### How to Generate Translations

The file `src/strings/csv/en.csv` has all the human-readable strings in the app. If you're going to make text changes (
including adding new text), you'll need to edit that file as well as the translation files for other languages.

We use an automatic translation tool that generates translations using OpenAI's API.

Get an OpenAI API key from your OpenAI account administrator or create one
using [the OpenAI platform console](https://platform.openai.com/api-keys). It should have write permission on the
Responses API.

Put the key in your `.env` file under the name `OPENAI_API_KEY`.

To translate newly-added or edited strings, you have two choices. You can do it as a one-off operation:

```shell
yarn translate
```

Or you can run autotranslate in "watch mode," which will watch for changes to `src/strings/csv/en.csv` and automatically
request translations as needed. You can leave it running in the background.

```shell
yarn translate:start &
```

### How to Generate RTK Query code

The file `./rtk-codegen.config.ts` configures the endpoints to be generated, and the destination files. You will need to
update this file to generate new sets of API.

1. Update `./rtk-codegen.config.ts`
2. Generate the client and types from an instance serving `/v3/api-docs`. Run one of these commands:

   ```shell
   PUBLIC_TERRAWARE_API=https://staging.terraware.io yarn generate-queries
   PUBLIC_TERRAWARE_API=http://localhost:8080 yarn generate-queries
   ```

   Do not hand-edit files under `src/queries/generated/`. Fix the generator configuration or the schema and regenerate.

3. Add tags/invalidations. This step is necessary for RTK Query to function correctly. This configures data invalidation
   behaviors. Add `providedTags`/`invalidateTags` behaviors to endpoints under `src/queries/extensions`.

## How to Contribute

Before putting up a pull request, make sure to run the following commands. The CI will check that these steps are
completed.

```shell
yarn generate-queries # regenerate RTK Query endpoints for any server side API changes
yarn format          # run code formatter
yarn lint:dev        # run linter for local development (CI runs the stricter `yarn lint`)
yarn ts              # run the typescript types checker
yarn test            # run the rstest (unit and integration) tests
# If you added or changed strings in src/strings/csv/en.csv, also run:
#   yarn translate   # generate translations; requires OPENAI_API_KEY in .env
# run the end to end tests, see the section below for more details
```

Tip: you can run everything except the end-to-end tests using:

```shell
yarn generate-queries && yarn format && yarn lint:dev && yarn ts && yarn test
```

## How to Run the End-to-End Tests

Execute this command before each run of the end-to-end tests. This script does two things. #1 it downloads and start a
Docker image for the terraware backend server and #2 it resets the state of the `terraware` database.

```shell
yarn server:reset
```

Tip: if you want to save the contents of a `terraware` database that you're using for manual testing, you can dump the
contents of that database and reload them later. You can also rename the existing database using the following commands.

```shell
# connect to another local psql database that isn't terraware
psql postgres
# rename the existing terraware database to save its contents
ALTER DATABASE terraware RENAME TO terrawareTEMP;
```

If this is your first time running the end-to-end tests, run this to install the necessary dependencies:

```shell
yarn playwright install
```

To run the end-to-end tests:

```shell
yarn server:reset   # start server and reset database state
yarn start:dev      # start the frontend
yarn playwright:run # run the tests on the command line and generate a report
yarn playwright:run --debug # run the tests on the command line in debug mode and generate a report
yarn docker:stop    # don't forget to stop the server when you're done
```

## Connecting to the Database

If you want to examine or change the database that's used for your local testing, you can run the PostgreSQL interactive
command-line client. This will only work after you've run `scripts/resetdb.sh` or `yarn docker:start`.

```shell
docker compose exec postgres psql -U postgres terraware
```

To exit the PostgreSQL client, type `\quit` or hit control-D.

## Running a prod-like build locally with `nginx`

Developer builds use non-optimized, hot-reloading builds served via
rsbuild on http://localhost:3000 . These are ideal for the normal
developer workflow, but you'll want to run a production-like build in
order to test changes to:

- The `nginx` configuration (`nginx/default.conf.template`)
- The build process
- The optimization/packaging process

then run the following steps to launch a prod-like build on
http://localhost:3001 :

(Note that you have to have this in .env before building: `PUBLIC_TERRAWARE_API=http://localhost:8080`)

```shell
yarn docker:start:prod      # run once to start terraware-server and nginx
yarn generate-strings       # optional: only run if new strings have been added since last build
yarn build                  # run each time JS/CSS/image resources change (including strings)
curl http://localhost:3001  # optional: verify that nginx is running correctly
```

Each time you change JS, Typescript, CSS, or other static resources,
you must re-run `yarn build`.

When finished, shut down the prod-like build with:

```shell
yarn docker:stop:prod
```

## Useful links

- [The API Swagger documentation](http://localhost:8080/docs)
- [Buildkite pipeline (builds and deployments)](https://buildkite.com/terraformation/terraware-web); see also
  [.buildkite/README.md](.buildkite/README.md)
- [PostgreSQL command line client docs](https://www.postgresql.org/docs/current/app-psql.html)
- [Remote backend instructions (running a local FE with staging/production BE)](https://github.com/terraware/terraware-web/tree/main/remote-backend#readme)
