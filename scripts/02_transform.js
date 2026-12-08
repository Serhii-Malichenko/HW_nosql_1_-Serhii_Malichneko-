
// scripts/02_transform.js
// Run: mongosh "YOUR_URI" --file scripts/02_transform.js

db = db.getSiblingDB("spotify");
db["tracks"].drop();

db["tracks_raw"].aggregate([

  // ======================================================
  // Stage 1: Project required fields
  // ======================================================
  {
    $project: {
      _id: 0,
      track_id: 1,
      track_name: 1,
      album_name: 1,
      explicit: 1,
      popularity: 1,
      duration_ms: 1,
      track_genre: 1,
      danceability: 1,
      energy: 1,
      loudness: 1,
      speechiness: 1,
      acousticness: 1,
      instrumentalness: 1,
      liveness: 1,
      valence: 1,
      tempo: 1,
      key: 1,
      mode: 1,
      time_signature: 1,
      artists_raw: "$artists"
    }
  },

  // ======================================================
  // Stage 2: Split artists string into an array
  // ======================================================
  {
    $addFields: {
      artists: {
        $map: {
          input: { $split: ["$artists_raw", ";"] },
          as: "artist",
          in: { $trim: { input: "$$artist" } }
        }
      }
    }
  },

  // ======================================================
  // Stage 3: Create audio_features and calculated fields
  // ======================================================
  {
    $addFields: {
      audio_features: {
        danceability: "$danceability",
        energy: "$energy",
        loudness: "$loudness",
        speechiness: "$speechiness",
        acousticness: "$acousticness",
        instrumentalness: "$instrumentalness",
        liveness: "$liveness",
        valence: "$valence",
        tempo: "$tempo",
        key: "$key",
        mode: "$mode",
        time_signature: "$time_signature"
      },

      duration_sec: {
        $round: [
          { $divide: ["$duration_ms", 1000] },
          1
        ]
      },

      popularity_tier: {
        $switch: {
          branches: [
            {
              case: { $gte: ["$popularity", 70] },
              then: "high"
            },
            {
              case: { $gte: ["$popularity", 40] },
              then: "medium"
            }
          ],
          default: "low"
        }
      }
    }
  },

  // ======================================================
  // Stage 4: Remove old fields
  // ======================================================
  {
    $unset: [
      "artists_raw",
      "danceability",
      "energy",
      "loudness",
      "speechiness",
      "acousticness",
      "instrumentalness",
      "liveness",
      "valence",
      "tempo",
      "key",
      "mode",
      "time_signature"
    ]
  },

  // ======================================================
  // Stage 5: Save results into tracks collection
  // ======================================================
  { $out: "tracks" }

]);

print("Transformation completed.");
print("Documents in tracks: " + db["tracks"].countDocuments());
print("Sample document:");
printjson(db["tracks"].findOne());
