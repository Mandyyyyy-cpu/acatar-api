import "dotenv/config";

import express from "express";
import bcrypt from "bcryptjs";
import { PrismaClient } from "./lib/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";


const app = express();

app.use(express.json());


const databaseUrl = process.env.DATABASE_URL;


if (!databaseUrl) {

  throw new Error(
    "DATABASE_URL is missing"
  );

}


const url = new URL(databaseUrl);


const adapter = new PrismaMariaDb({

  host:
    url.hostname,

  port:
    Number(url.port || 3306),

  user:
    decodeURIComponent(
      url.username
    ),

  password:
    decodeURIComponent(
      url.password
    ),

  database:
    url.pathname.replace(
      /^\//,
      ""
    ),

  connectionLimit: 5,

});


const prisma = new PrismaClient({
  adapter,
});



app.get(
  "/",
  (_req, res) => {

    res.json({

      ok: true,

      message:
        "acatar-api is running",

    });

  }
);



app.get(
  "/test-db",
  async (_req, res) => {

    try {


      const user =
        await prisma.user.findUnique({

          where: {

            account:
              "YLMGK2",

          },


          select: {

            id: true,

            account: true,


            nfts: {

              where: {

                type:
                  "INITIAL",

              },


              select: {

                name: true,

                imageUrl: true,

                type: true,

              },

            },

          },

        });



      res.json({

        ok: true,

        user,

      });


    } catch (error) {


      console.error(error);


      res.status(500).json({

        ok: false,

        error:
          error instanceof Error
            ? error.message
            : String(error),

      });


    }

  }
);



app.post(
  "/login",
  async (req, res) => {

    try {

      const {
        account,
        password,
      } = req.body ?? {};


      if (
        typeof account !== "string" ||
        typeof password !== "string"
      ) {

        return res.status(400).json({
          ok: false,
          message: "账号和密码不能为空",
        });

      }


      const normalizedAccount =
        account.trim().toUpperCase();


      const user =
        await prisma.user.findUnique({

          where: {
            account: normalizedAccount,
          },

          select: {

            id: true,
            account: true,
            passwordHash: true,

            nfts: {

              where: {
                type: "INITIAL",
              },

              select: {
                id: true,
                name: true,
                imageUrl: true,
                type: true,
              },

              take: 1,

            },

          },

        });


      if (!user) {

        return res.status(401).json({
          ok: false,
          message: "账号或密码错误",
        });

      }


      const passwordMatched =
        await bcrypt.compare(
          password,
          user.passwordHash
        );


      if (!passwordMatched) {

        return res.status(401).json({
          ok: false,
          message: "账号或密码错误",
        });

      }


      const initialNft =
        user.nfts[0] ?? null;


      return res.json({

        ok: true,

        user: {
          id: user.id,
          account: user.account,
          nft: initialNft,
        },

      });


    } catch (error) {

      console.error(
        "POST /login failed:",
        error
      );


      return res.status(500).json({

        ok: false,

        message:
          "服务器内部错误",

        error:
          error instanceof Error
            ? error.message
            : String(error),

      });

    }

  }
);


app.get(
  "/user/:account",
  async (req, res) => {

    try {

      const normalizedAccount =
        req.params.account
          .trim()
          .toUpperCase();


      const user =
        await prisma.user.findUnique({

          where: {
            account: normalizedAccount,
          },

          select: {

            id: true,
            account: true,

            nfts: {

              where: {
                type: "INITIAL",
              },

              select: {
                id: true,
                name: true,
                imageUrl: true,
                type: true,
              },

              take: 1,

            },

          },

        });


      if (!user) {

        return res.status(404).json({
          ok: false,
          message: "用户不存在",
        });

      }


      const initialNft =
        user.nfts[0] ?? null;


      return res.json({

        ok: true,

        user: {
          id: user.id,
          account: user.account,
          nft: initialNft,
        },

      });


    } catch (error) {

      console.error(
        "GET /user/:account failed:",
        error
      );


      return res.status(500).json({

        ok: false,

        message: "服务器内部错误",

      });

    }

  }
);


app.get(
  "/test-daily-nfts/:account",
  async (req, res) => {

    try {

      const account =
        req.params.account
          .trim()
          .toUpperCase();


      const user =
        await prisma.user.findUnique({

          where: {
            account,
          },

          select: {

            account: true,

            nfts: {

              select: {
                id: true,
                name: true,
                imageUrl: true,
                type: true,
              },

            },

          },

        });


      if (!user) {

        return res.status(404).json({
          ok: false,
          message: "用户不存在",
        });

      }


      const initial =
        user.nfts.filter(
          (nft) =>
            nft.type === "INITIAL"
        );


      const daily =
        user.nfts.filter(
          (nft) =>
            nft.type === "DAILY_DRAW"
        );


      return res.json({

        ok: true,

        account: user.account,

        counts: {
          initial: initial.length,
          dailyDraw: daily.length,
        },

        dailyDrawNfts: daily,

      });


    } catch (error) {

      console.error(
        "GET /test-daily-nfts failed:",
        error
      );


      return res.status(500).json({

        ok: false,

        message:
          "服务器内部错误",

      });

    }

  }
);


app.post(
  "/draw",
  async (req, res) => {

    try {

      const account =
        typeof req.body?.account === "string"
          ? req.body.account.trim().toUpperCase()
          : "";


      if (!account) {

        return res.status(400).json({
          ok: false,
          message: "账号不能为空",
        });

      }


      const user =
        await prisma.user.findUnique({

          where: {
            account,
          },

          select: {
            id: true,
            account: true,
          },

        });


      if (!user) {

        return res.status(404).json({
          ok: false,
          message: "用户不存在",
        });

      }


      const beijingDate =
        new Intl.DateTimeFormat(
          "en-CA",
          {
            timeZone: "Asia/Shanghai",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }
        ).format(new Date());


      const existing =
        await prisma.dailyDraw.findUnique({

          where: {

            userId_drawDate: {
              userId: user.id,
              drawDate: beijingDate,
            },

          },

          select: {

            id: true,
            drawDate: true,

            nft: {

              select: {
                id: true,
                name: true,
                imageUrl: true,
                type: true,
              },

            },

          },

        });


      if (existing) {

        return res.json({

          ok: true,
          alreadyDrawn: true,

          draw: {
            id: existing.id,
            drawDate: existing.drawDate,
            nft: existing.nft,
          },

        });

      }


      const pool =
        await prisma.nFT.findMany({

          where: {
            type: "DAILY_DRAW",
            ownerId: null,
          },

          select: {
            id: true,
            name: true,
            imageUrl: true,
            type: true,
          },

        });


      if (pool.length === 0) {

        return res.status(500).json({
          ok: false,
          message: "每日佛像池为空",
        });

      }


      const history =
        await prisma.dailyDraw.findMany({

          where: {
            userId: user.id,
          },

          select: {
            nftId: true,
          },

        });


      const usedIds =
        new Set(
          history.map(
            (item) => item.nftId
          )
        );


      const availablePool =
        pool.filter(
          (item) =>
            !usedIds.has(item.id)
        );


      const drawPool =
        availablePool.length > 0
          ? availablePool
          : pool;


      const selectedNft =
        drawPool[
          Math.floor(
            Math.random() * drawPool.length
          )
        ];


      const created =
        await prisma.dailyDraw.create({

          data: {
            userId: user.id,
            nftId: selectedNft.id,
            drawDate: beijingDate,
          },

          select: {
            id: true,
            drawDate: true,
          },

        });


      return res.json({

        ok: true,
        alreadyDrawn: false,

        draw: {
          id: created.id,
          drawDate: created.drawDate,
          nft: selectedNft,
        },

      });


    } catch (error) {

      console.error(
        "POST /draw failed:",
        error
      );


      return res.status(500).json({

        ok: false,

        message:
          "服务器内部错误",

        error:
          error instanceof Error
            ? error.message
            : String(error),

      });

    }

  }
);


app.get("/test-tcp", async (_req, res) => {

  const net = await import("node:net");

  const socket = net.createConnection({
    host: "10.0.1.5",
    port: 3306,
  });

  const timer = setTimeout(() => {
    socket.destroy();

    res.status(500).json({
      ok: false,
      message: "TCP connection timeout",
    });
  }, 5000);

  socket.on("connect", () => {
    clearTimeout(timer);
    socket.destroy();

    res.json({
      ok: true,
      message: "TCP 10.0.1.5:3306 connected",
    });
  });

  socket.on("error", (error) => {
    clearTimeout(timer);

    res.status(500).json({
      ok: false,
      message: error.message,
      code: (error as NodeJS.ErrnoException).code,
    });
  });

});


app.get("/test-mariadb", async (_req, res) => {

  let connection;

  try {

    const mariadb = await import("mariadb");

    connection = await mariadb.createConnection({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ""),
      connectTimeout: 5000,
    });

    const rows =
      await connection.query(
        "SELECT DATABASE() AS db, 1 AS ok"
      );

    return res.json({
      ok: true,
      result: rows[0],
    });

  } catch (error) {

    console.error(
      "MariaDB direct test failed:",
      error
    );

    return res.status(500).json({
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : String(error),
    });

  } finally {

    if (connection) {
      await connection.end();
    }

  }

});


app.get("/daily-record/:account", async (req, res) => {
  try {
    const account =
      req.params.account.trim().toUpperCase();

    const user =
      await prisma.user.findUnique({
        where: { account },
        select: { id: true },
      });

    if (!user) {
      return res.status(404).json({
        ok: false,
        message: "用户不存在",
      });
    }

    const drawDate =
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

    const draw =
      await prisma.dailyDraw.findUnique({
        where: {
          userId_drawDate: {
            userId: user.id,
            drawDate,
          },
        },
        include: {
          nft: true,
        },
      });

    return res.json({
      ok: true,
      drawDate,
      draw,
    });

  } catch (error) {
    console.error("GET /daily-record failed:", error);

    return res.status(500).json({
      ok: false,
      message: "服务器内部错误",
    });
  }
});


app.get("/daily/records/:account", async (req, res) => {
  try {
    const account =
      req.params.account.trim().toUpperCase();

    const year = Number(req.query.year);
    const month = Number(req.query.month);

    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12
    ) {
      return res.status(400).json({
        ok: false,
        message: "year 或 month 参数无效",
      });
    }

    const user =
      await prisma.user.findUnique({
        where: { account },
        select: { id: true },
      });

    if (!user) {
      return res.status(404).json({
        ok: false,
        message: "用户不存在",
      });
    }

    const monthText =
      String(month).padStart(2, "0");

    const startDate =
      `${year}-${monthText}-01`;

    const lastDay =
      new Date(year, month, 0).getDate();

    const endDate =
      `${year}-${monthText}-${String(lastDay).padStart(2, "0")}`;

    const records =
      await prisma.dailyDraw.findMany({
        where: {
          userId: user.id,
          drawDate: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: {
          drawDate: "asc",
        },
        include: {
          nft: true,
        },
      });

    return res.json({
      ok: true,
      year,
      month,
      records,
    });

  } catch (error) {
    console.error("GET /daily/records failed:", error);

    return res.status(500).json({
      ok: false,
      message: "服务器内部错误",
    });
  }
});


app.listen(
  9000,
  "0.0.0.0",
  () => {

    console.log(
      "acatar-api listening on port 9000"
    );

  }
);