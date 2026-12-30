const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const dotenv = require('dotenv');
const { createRemoteJWKSet, jwtVerify } = require('jose-cjs');
const app = express()
const PORT = process.env.PORT || 8000
dotenv.config();

const uri = process.env.AUTH_URI;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

app.use(cors());
app.use(express.json());

const JWKS = createRemoteJWKSet(
    new URL(`${process.env.NEXT_PUBLIC_CLIENT_URL}/api/auth/jwks`)
)

const verifyToken = async (req, res, next) => {
    const authHeader = req?.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    try {
        const { payload } = await jwtVerify(token, JWKS);
        req.user = payload;
        next();
    } catch (error) {
        return res.status(403).json({ message: "Forbidden" })
    }
}

const multer = require("multer");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
});

async function run() {
    try {
        await client.connect();

        const db = client.db("DigitalLifeLessons");
        const lessonCollection = db.collection("lessons");

        // get tutor data in home page
        // app.get("/homePageTutorData", async (req, res) => {
        //     const result = await tutorCollection.aggregate([{ $limit: 6 }]).toArray()
        //     res.send(result);
        // })

        // post api for adding a new lesson
        app.post("/addLesson", upload.single("image"), async (req, res) => {
            try {
                const { title, description, category, tone, access, visibility } = req.body;
            
                if (!title?.trim() || !description?.trim() || !category || !tone || !access) {
                    return res.status(400).send({
                        message: "Please provide all required fields."
                    });
                }

                if (!["free", "premium"].includes(access)) {
                    return res.status(400).json({
                        message: "Invalid access level."
                    });
                }
            
                const lessonData = {
                    title,
                    description,
                    category,
                    emotionalTone: tone,
                    visibility: visibility || "Public",
                    accessLevel: access === "premium" ? "Premium" : "Free",
                
                    image: req.file
                        ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
                        : null,
                
                    likes: [],
                    likesCount: 0,
                    favoritesCount: 0,
                    viewsCount: 0,
                
                    isFeatured: false,
                    isReviewed: false,
                
                    createdAt: new Date(),
                    updatedAt: new Date(),
                
                    comments: [],
                    reports: [],
                    reportCount: 0,
                    shareUrl: null
                };
            
                const result = await lessonCollection.insertOne(lessonData);
            
                res.status(201).send({
                    message: "Lesson added successfully.",
                    insertedId: result.insertedId
                });
            
            } catch (error) {
                console.error("Add lesson error:", error);
            
                res.status(500).send({
                    message: "Failed to add lesson."
                });
            }
        });

        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // await client.close();
    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send('Hello World!')
})

app.listen(PORT, () => {
    console.log(`Example app listening on port ${PORT}`)
})
