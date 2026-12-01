import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const MISSING_ID = "01900000-0000-7000-8000-000000000000";
const CONCURRENT_MOVES = 12;

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
let asha: SignedInUser;
let bina: SignedInUser;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  ({ app, services } = createIntegrationApp(prisma));
  asha = await createSignedInUser(prisma, services, "asha@example.com");
  bina = await createSignedInUser(prisma, services, "bina@example.com");
});

async function createProject(user: SignedInUser, title: string, status?: string) {
  const response = await request(app)
    .post("/v1/projects")
    .set("Cookie", user.cookie)
    .send({ title, ...(status ? { status } : {}) })
    .expect(201);
  return readBody(response, "Project");
}

function moveProject(user: SignedInUser, id: string, body: object) {
  return request(app).post(`/v1/projects/${id}/move`).set("Cookie", user.cookie).send(body);
}

/** The stored board as "STATUS:position:title", straight from the database. */
async function storedBoard(userId: string) {
  const rows = await prisma.project.findMany({
    where: { userId },
    orderBy: [{ status: "asc" }, { position: "asc" }],
  });
  return rows.map((row) => `${row.status}:${String(row.position)}:${row.title}`);
}

/** Every column holds positions 0..n-1 exactly once. */
async function expectGapFree(userId: string) {
  const rows = await prisma.project.findMany({ where: { userId } });
  for (const status of ["PENDING", "ONGOING", "DONE"] as const) {
    const positions = rows
      .filter((row) => row.status === status)
      .map((row) => row.position)
      .sort((a, b) => a - b);
    expect(positions).toEqual(positions.map((_, index) => index));
  }
}

describe("POST /v1/projects", () => {
  it("adds projects to the end of their column", async () => {
    await createProject(asha, "First");
    const second = await createProject(asha, " Second ");
    const ongoing = await createProject(asha, "Ongoing", "ONGOING");

    expect(second).toMatchObject({ title: "Second", status: "PENDING", position: 1 });
    expect(ongoing).toMatchObject({ status: "ONGOING", position: 0 });
  });

  it("returns 400 for a blank title or unknown column, and 401 when logged out", async () => {
    await request(app)
      .post("/v1/projects")
      .set("Cookie", asha.cookie)
      .send({ title: "  " })
      .expect(400);
    await request(app)
      .post("/v1/projects")
      .set("Cookie", asha.cookie)
      .send({ title: "A", status: "BLOCKED" })
      .expect(400);
    await request(app).post("/v1/projects").send({ title: "A" }).expect(401);
  });
});

describe("GET /v1/projects", () => {
  it("lists the caller's board by column then position, paging across columns", async () => {
    await createProject(asha, "D", "DONE");
    await createProject(asha, "O", "ONGOING");
    await createProject(asha, "P1");
    await createProject(asha, "P2");
    await createProject(bina, "Not mine");

    const first = readBody(
      await request(app).get("/v1/projects?limit=3").set("Cookie", asha.cookie).expect(200),
      "ProjectPage",
    );
    const second = await request(app)
      .get(`/v1/projects?limit=3&cursor=${first.nextCursor ?? ""}`)
      .set("Cookie", asha.cookie)
      .expect(200);

    expect(first.items.map((project) => project.title)).toEqual(["P1", "P2", "O"]);
    expect(second.body).toMatchObject({ items: [{ title: "D" }], nextCursor: null });
  });

  it("filters by column and returns 400 for a bad cursor", async () => {
    await createProject(asha, "P");
    await createProject(asha, "O", "ONGOING");

    const ongoing = await request(app)
      .get("/v1/projects?status=ONGOING")
      .set("Cookie", asha.cookie)
      .expect(200);
    expect(readBody(ongoing, "ProjectPage").items.map((project) => project.title)).toEqual(["O"]);
    await request(app).get("/v1/projects?cursor=bad").set("Cookie", asha.cookie).expect(400);
  });
});

describe("POST /v1/projects/{projectId}/move", () => {
  it("moves within and across columns, shifting the others", async () => {
    const a = await createProject(asha, "A");
    await createProject(asha, "B");
    await createProject(asha, "C");
    await createProject(asha, "X", "ONGOING");

    await moveProject(asha, a.id, { status: "PENDING", position: 2 }).expect(200);
    expect(await storedBoard(asha.userId)).toEqual([
      "PENDING:0:B",
      "PENDING:1:C",
      "PENDING:2:A",
      "ONGOING:0:X",
    ]);

    const moved = await moveProject(asha, a.id, { status: "ONGOING", position: 0 }).expect(200);
    expect(moved.body).toMatchObject({ status: "ONGOING", position: 0 });
    expect(await storedBoard(asha.userId)).toEqual([
      "PENDING:0:B",
      "PENDING:1:C",
      "ONGOING:0:A",
      "ONGOING:1:X",
    ]);
  });

  it("places a project last when the position is past the end", async () => {
    const a = await createProject(asha, "A");
    await createProject(asha, "D", "DONE");

    const moved = await moveProject(asha, a.id, { status: "DONE", position: 50 }).expect(200);

    expect(moved.body).toMatchObject({ status: "DONE", position: 1 });
  });

  it("keeps every column gap-free under many concurrent moves", async () => {
    const projects: Awaited<ReturnType<typeof createProject>>[] = [];
    for (let index = 0; index < 6; index += 1) {
      projects.push(await createProject(asha, `P${String(index)}`));
    }
    const statuses = ["PENDING", "ONGOING", "DONE"];

    await Promise.all(
      Array.from({ length: CONCURRENT_MOVES }, (_, index) => {
        const project = projects[index % projects.length];
        if (!project) throw new Error("missing project");
        return moveProject(asha, project.id, {
          status: statuses[index % statuses.length],
          position: index % 3,
        }).expect(200);
      }),
    );

    await expectGapFree(asha.userId);
    expect(await prisma.project.count({ where: { userId: asha.userId } })).toBe(6);
  });

  it("returns 400 for a negative position or unknown column, and 404 for another user's project", async () => {
    const mine = await createProject(asha, "A");
    const binas = await createProject(bina, "B");

    await moveProject(asha, mine.id, { status: "DONE", position: -1 }).expect(400);
    await moveProject(asha, mine.id, { status: "LATER", position: 0 }).expect(400);
    await moveProject(asha, mine.id, { status: "DONE" }).expect(400);
    await moveProject(asha, binas.id, { status: "DONE", position: 0 }).expect(404);
    await moveProject(asha, MISSING_ID, { status: "DONE", position: 0 }).expect(404);
    expect(await storedBoard(bina.userId)).toEqual(["PENDING:0:B"]);
  });
});

describe("PATCH and DELETE /v1/projects/{projectId}", () => {
  it("edits the title and description without moving the project", async () => {
    await createProject(asha, "First");
    const second = await createProject(asha, "Second");

    const response = await request(app)
      .patch(`/v1/projects/${second.id}`)
      .set("Cookie", asha.cookie)
      .send({ title: "Renamed", description: "Notes" })
      .expect(200);

    expect(response.body).toMatchObject({ title: "Renamed", description: "Notes", position: 1 });
  });

  it("closes the gap a deleted project leaves, and returns 404 for another user's", async () => {
    await createProject(asha, "A");
    const b = await createProject(asha, "B");
    await createProject(asha, "C");
    const binas = await createProject(bina, "Theirs");

    await request(app).delete(`/v1/projects/${b.id}`).set("Cookie", asha.cookie).expect(204);
    await request(app).delete(`/v1/projects/${binas.id}`).set("Cookie", asha.cookie).expect(404);
    await request(app)
      .patch(`/v1/projects/${binas.id}`)
      .set("Cookie", asha.cookie)
      .send({ title: "Mine" })
      .expect(404);

    expect(await storedBoard(asha.userId)).toEqual(["PENDING:0:A", "PENDING:1:C"]);
    expect(await storedBoard(bina.userId)).toEqual(["PENDING:0:Theirs"]);
  });
});
