db = db.getSiblingDB("spotify");

print("\n========== TASK 1: EXPLAIN WITHOUT INDEX ==========");

const explainResult = db.tracks.find({
    track_genre: "pop",
    "audio_features.danceability": { $gte: 0.7 }
}).sort({
    popularity: -1
}).hint({ $natural: 1 }).explain("executionStats");

printjson(explainResult);


print("\n========== TASK 1: CREATE INDEX ==========");

db.tracks.createIndex({
    track_genre: 1,
    "audio_features.danceability": 1,
    popularity: -1
});

print("Index created successfully.");


print("\n========== TASK 1: EXPLAIN WITH INDEX ==========");

const explainWithIndex = db.tracks.find({
    track_genre: "pop",
    "audio_features.danceability": { $gte: 0.7 }
}).sort({
    popularity: -1
}).explain("executionStats");

printjson(explainWithIndex);



// ======================================================
// TASK 2: Compound Index for Work-background Tracks
// ======================================================

print("\n========== TASK 2: CREATE COMPOUND INDEX ==========");

db.tracks.createIndex({
    "audio_features.instrumentalness": 1,
    "audio_features.speechiness": 1,
    explicit: 1
});

print("Work-background compound index created.");

print("\n========== TASK 2: EXPLAIN WITH INDEX ==========");

const workExplain = db.tracks.find({
    "audio_features.instrumentalness": { $gt: 0.5 },
    "audio_features.speechiness": { $lt: 0.1 },
    explicit: false
}).explain("executionStats");

printjson(workExplain);
