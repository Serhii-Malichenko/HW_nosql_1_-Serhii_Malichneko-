
db = db.getSiblingDB("spotify");

// ======================================================
// TASK 1: Party Tracks
// ======================================================

print("\n========== TASK 1: PARTY TRACKS ==========");

const partyQuery = {
    "audio_features.danceability": { $gt: 0.7 },
    "audio_features.energy": { $gt: 0.7 },
    duration_ms: { $gte: 180000, $lte: 300000 }
};

print("Party tracks found: " + db.tracks.countDocuments(partyQuery));

db.tracks.find(
    partyQuery,
    {
        _id: 0,
        track_name: 1,
        artists: 1,
        duration_ms: 1,
        "audio_features.danceability": 1,
        "audio_features.energy": 1
    }
).limit(20).forEach(printjson);


// ======================================================
// TASK 2: Artists with all tracks having popularity >= 60
// ======================================================

print("\n========== TASK 2: POPULAR ARTISTS ==========");

db.tracks.aggregate([
    { $unwind: "$artists" },
    {
        $group: {
            _id: "$artists",
            track_count: { $sum: 1 },
            min_popularity: { $min: "$popularity" },
            avg_popularity: { $avg: "$popularity" }
        }
    },
    {
        $match: {
            track_count: { $gte: 3 },
            min_popularity: { $gte: 60 }
        }
    },
    {
        $project: {
            _id: 0,
            artist: "$_id",
            track_count: 1,
            min_popularity: 1,
            avg_popularity: { $round: ["$avg_popularity", 1] }
        }
    },
    { $sort: { avg_popularity: -1 } },
    { $limit: 20 }
]).forEach(printjson);


// ======================================================
// TASK 3: Outlier Tracks
// ======================================================

print("\n========== TASK 3: OUTLIER TRACKS ==========");

db.tracks.aggregate([
    {
        $group: {
            _id: "$track_genre",
            avg_tempo: { $avg: "$audio_features.tempo" },
            std_dev: { $stdDevPop: "$audio_features.tempo" }
        }
    },
    {
        $addFields: {
            outlier_threshold: {
                $add: [
                    "$avg_tempo",
                    { $multiply: [2, "$std_dev"] }
                ]
            }
        }
    },
    {
        $lookup: {
            from: "tracks",
            let: {
                genre: "$_id",
                threshold: "$outlier_threshold"
            },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$track_genre", "$$genre"] },
                                { $gt: ["$audio_features.tempo", "$$threshold"] }
                            ]
                        }
                    }
                },
                {
                    $project: {
                        _id: 1,
                        track_name: 1,
                        popularity: 1,
                        artists: 1,
                        "audio_features.tempo": 1
                    }
                }
            ],
            as: "outlier_tracks"
        }
    },
    {
        $project: {
            _id: 0,
            genre: "$_id",
            avg_tempo: { $round: ["$avg_tempo", 1] },
            outlier_threshold: { $round: ["$outlier_threshold", 1] },
            outlier_tracks: 1
        }
    },
    { $sort: { genre: 1 } }
]).forEach(printjson);


// ======================================================
// TASK 4: Work-background Tracks
// ======================================================

print("\n========== TASK 4: WORK-BACKGROUND TRACKS ==========");

const workQuery = {
    "audio_features.loudness": { $lt: -10 },
    "audio_features.speechiness": { $lt: 0.1 },
    "audio_features.instrumentalness": { $gt: 0.5 },
    explicit: false
};

print("Work-background tracks found: " + db.tracks.countDocuments(workQuery));

db.tracks.find(
    workQuery,
    {
        _id: 0,
        track_name: 1,
        artists: 1,
        track_genre: 1,
        explicit: 1,
        "audio_features.loudness": 1,
        "audio_features.speechiness": 1,
        "audio_features.instrumentalness": 1
    }
).limit(20).forEach(printjson);

print("\n========== ALL TASKS COMPLETED ==========");
