# Spotify Tracks — MongoDB NoSQL Homework

## Project Overview

This project demonstrates working with MongoDB using a Spotify tracks dataset.

The main objectives are:
- Load raw CSV data into MongoDB.
- Transform flat data into a document-oriented schema using an aggregation pipeline.
- Perform queries using filtering, aggregation, array operators, and nested fields.
- Create compound indexes and analyze query performance using `explain("executionStats")`.
- Understand document modeling, aggregation operators, and index optimization.

**Database:** `spotify`  
**Main collection:** `tracks`  
**Dataset size:** 113,999 documents

## Project Structure

```text
HW_nosql_1/
│
├── data/
│   └── dataset/
│       └── dataset.csv
│
├── scripts/
│   ├── 01_load_data.py
│   └── 02_transform.js
│
├── queries/
│   ├── part2_queries.js
│   └── part3_indexes.js
│
├── .gitignore
├── requirements.txt
└── README.md
```

The dataset, `.env` file, and virtual environment are excluded from Git.

## Requirements and Setup

### Technologies

- Python 3.14
- MongoDB Atlas
- MongoDB Shell (`mongosh`)
- PyMongo
- Pandas

### Python dependencies

Install the dependencies:

```bash
pip install -r requirements.txt
```

The `requirements.txt` file contains:

```text
pymongo==4.20.2
pandas==3.1.2
kaggle==1.6.14
python-dotenv==1.2.4
tqdm==4.66.4
```

### Environment configuration

Create a `.env` file in the project root:

```env
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/
```

Replace the example connection string with your MongoDB Atlas connection string.

The `.env` file is not committed to the repository because it contains connection credentials.

### Dataset

Download the Spotify tracks dataset and place the CSV file at:

```text
data/dataset/dataset.csv
```

### Execution order

Run the scripts in the following order:

1. Load the raw CSV data using `scripts/01_load_data.py`.
2. Transform the raw collection using `scripts/02_transform.js`.
3. Execute the data queries using `queries/part2_queries.js`.
4. Execute the index analysis using `queries/part3_indexes.js`.

## Part 1 — Data Loading and Schema Design

### 1.1. Loading raw data

The Python script `scripts/01_load_data.py` loads the Spotify CSV dataset into MongoDB.

The script performs the following operations:

1. Loads environment variables from `.env`.
2. Connects to the MongoDB Atlas database `spotify`.
3. Removes the existing `tracks_raw` collection to allow a clean reload.
4. Reads the CSV file using Pandas.
5. Converts fields to appropriate data types:
   - Boolean: `explicit`
   - Integer: `popularity`, `duration_ms`, `key`, `mode`, `time_signature`
   - Float: audio feature fields such as `danceability`, `energy`, `tempo`, and others.
6. Removes records without an artist or track name.
7. Inserts documents in batches of 1,000.

**Result:** 113,999 documents successfully loaded into `tracks_raw`.

### 1.2. Schema transformation using Aggregation Pipeline

The JavaScript script `scripts/02_transform.js` transforms the raw collection into a document-oriented structure.

The transformation is performed directly in MongoDB using an aggregation pipeline.

Main operations:

1. **Projection (`$project`)** — selects the required fields.
2. **Array transformation (`$addFields`, `$map`, `$split`, `$trim`)** — converts the artists string into an array and removes extra spaces.
3. **Nested object creation (`$addFields`)** — groups audio characteristics into an `audio_features` object.
4. **Calculated fields**:
   - `duration_sec` — track duration in seconds, rounded to one decimal place.
   - `popularity_tier` — popularity category:
     - `high`: popularity >= 70
     - `medium`: popularity >= 40
     - `low`: popularity < 40
5. **Cleanup (`$unset`)** — removes the original flat audio fields and temporary `artists_raw` field.
6. **Output (`$out`)** — writes the transformed documents into the `tracks` collection.

**Result:** 113,999 transformed documents in the `tracks` collection.

### 1.3. Database Schema

A transformed document has the following structure:

```json
{
  "_id": "ObjectId",
  "track_id": "string",
  "track_name": "string",
  "album_name": "string",
  "artists": [
    "Artist 1",
    "Artist 2"
  ],
  "popularity": 85,
  "duration_ms": 210000,
  "duration_sec": 210.0,
  "explicit": false,
  "track_genre": "pop",
  "popularity_tier": "high",
  "audio_features": {
    "danceability": 0.75,
    "energy": 0.82,
    "loudness": -5.2,
    "speechiness": 0.04,
    "acousticness": 0.12,
    "instrumentalness": 0.0,
    "liveness": 0.15,
    "valence": 0.68,
    "tempo": 120.5,
    "key": 5,
    "mode": 1,
    "time_signature": 4
  }
}
```

### 1.4. Theoretical Questions

**1. Why are audio characteristics stored in a separate `audio_features` object instead of being stored as flat fields? When is this approach beneficial, and when can it cause problems?**

Grouping related audio characteristics into a nested object provides a more logical and organized document structure. All audio-related attributes are stored together, making the schema easier to understand and maintain.

This approach is beneficial when fields belong to the same logical entity, are frequently accessed together, or represent a distinct group of attributes. It also makes the document structure more expressive and supports queries using dot notation:

```javascript
db.tracks.find({
  "audio_features.danceability": { $gte: 0.7 }
});
```

However, deeply nested structures can make queries and updates more complex. They may also require careful index design when nested fields are frequently used for filtering or sorting.

**2. Why are artists stored as an array instead of a string? What queries become easier?**

Artists are stored as an array because a track can have multiple performers.

An array represents this relationship naturally and allows MongoDB to query individual artists without parsing a delimited string.

For example, finding tracks by a particular artist becomes straightforward:

```javascript
db.tracks.find({
  artists: "Drake"
});
```

MongoDB automatically matches an individual array element. Array operators such as `$in`, `$all`, and `$elemMatch` also make it easier to search and filter documents based on their array contents.

**3. What is the difference between `$out` and `$merge` in an aggregation pipeline?**

Both `$out` and `$merge` are aggregation pipeline stages used to write aggregation results into a collection. However, they have different behaviors.

- **`$out`** writes the complete aggregation result to a specified collection. If the target collection already exists, MongoDB replaces its contents with the new result. It is useful when the goal is to rebuild a collection from scratch.
- **`$merge`** writes aggregation results into an existing collection and provides more control over how documents are handled. Depending on its configuration, it can insert new documents, merge fields into existing documents, replace documents, keep existing documents, or report an error when a match is found.

Example of `$out`:

```javascript
db.tracks_raw.aggregate([
  { $project: { track_name: 1, artists: 1 } },
  { $out: "tracks_export" }
]);
```

Example of `$merge`:

```javascript
db.tracks_raw.aggregate([
  { $project: { track_id: 1, track_name: 1 } },
  {
    $merge: {
      into: "tracks_export",
      on: "track_id",
      whenMatched: "merge",
      whenNotMatched: "insert"
    }
  }
]);
```

In this project, `$out` is used because the transformed `tracks` collection is rebuilt from the raw data. `$merge` would be more suitable for incremental updates where existing documents should be preserved or updated.

Both stages must be used as the final stage of an aggregation pipeline.

**4. What does `$unwind` do, and why is it useful when working with arrays?**

The `$unwind` stage deconstructs an array field and creates a separate output document for each element of that array.

For example, a track with two artists:

```json
{
  "track_name": "Example Track",
  "artists": ["Artist A", "Artist B"]
}
```

After applying:

```javascript
{ $unwind: "$artists" }
```

MongoDB produces two documents:

```json
{ "track_name": "Example Track", "artists": "Artist A" }
{ "track_name": "Example Track", "artists": "Artist B" }
```

This is particularly useful when each array element must be processed independently.

In this project, `$unwind` is used to calculate statistics for individual artists. It allows tracks featuring multiple performers to contribute to each artist's statistics separately.

By default, `$unwind` does not output documents where the array is missing, null, or empty. The `preserveNullAndEmptyArrays` option can be used to retain such documents.

**5. What is the difference between `$stdDevPop` and `$stdDevSamp`?**

Both operators calculate standard deviation, which measures how spread out values are around their mean.

- **`$stdDevPop`** calculates population standard deviation. It assumes that the available values represent the entire population and divides the squared deviations by the number of observations (`N`).
- **`$stdDevSamp`** calculates sample standard deviation. It assumes that the values represent a sample of a larger population and divides the squared deviations by `N - 1`.

Population standard deviation:

\[
\sigma = \sqrt{\frac{\sum (x_i-\mu)^2}{N}}
\]

Sample standard deviation:

\[
s = \sqrt{\frac{\sum (x_i-\bar{x})^2}{N-1}}
\]

In this project, `$stdDevPop` is used because the task requires calculating the average tempo and standard deviation for the available tracks in each genre.

The resulting standard deviation is used to identify unusually high tempo values.

## Part 2 — Data Queries

All four tasks are implemented in `queries/part2_queries.js`.

### Task 1. Party Tracks

**Objective:** Find tracks suitable for a party.

Conditions:
- `danceability` > 0.7
- `energy` > 0.7
- `duration_ms` between 180,000 and 300,000 milliseconds.

The query:

```javascript
const partyQuery = {
  "audio_features.danceability": { $gt: 0.7 },
  "audio_features.energy": { $gt: 0.7 },
  duration_ms: { $gte: 180000, $lte: 300000 }
};

db.tracks.countDocuments(partyQuery);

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
).limit(20);
```

**Result:** 7,311 matching tracks.

The script counts all matching documents and displays the first 20 results with a projection of the relevant fields.

### Task 2. Popular Artists

**Objective:** Find the top 20 artists whose tracks are consistently popular.

An artist is considered popular if:
- They have at least 3 tracks.
- Their minimum track popularity is at least 60.

The aggregation pipeline uses the following stages:

1. `$unwind` — separates individual artists from the `artists` array.
2. `$group` — groups tracks by artist and calculates:
   - Track count using `$sum`.
   - Minimum popularity using `$min`.
   - Average popularity using `$avg`.
3. `$match` — keeps artists with at least 3 tracks and minimum popularity >= 60.
4. `$project` — formats the output and rounds average popularity to one decimal place.
5. `$sort` — sorts artists by average popularity in descending order.
6. `$limit` — returns the top 20 artists.

The main aggregation query:

```javascript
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
      avg_popularity: {
        $round: ["$avg_popularity", 1]
      }
    }
  },
  { $sort: { avg_popularity: -1 } },
  { $limit: 20 }
]);
```

**Result:** 20 qualifying artists are returned, with their track count, minimum popularity, and average popularity.

### Task 3. Unusual Tracks

**Objective:** Identify tracks with unusually high tempo for their genre.

The task uses the following algorithm:

1. Calculate average tempo for each genre using `$avg`.
2. Calculate population standard deviation using `$stdDevPop`.
3. Calculate the outlier threshold:

   `average tempo + 2 * standard deviation`

4. Identify tracks whose tempo exceeds the threshold.
5. Use `$lookup` to retrieve matching tracks from the `tracks` collection.

#### Calculating genre statistics

```javascript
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
  }
]);
```

#### Retrieving outlier tracks using `$lookup`

The `$lookup` stage performs a correlated subquery against the same `tracks` collection.

For each genre, it passes two variables:
- `genre` — the current genre.
- `threshold` — the calculated outlier threshold.

The inner pipeline finds tracks belonging to that genre whose tempo is greater than the threshold.

```javascript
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
}
```

The final result contains the following fields:

- `genre` — genre name.
- `avg_tempo` — average tempo for the genre, rounded to one decimal place.
- `outlier_threshold` — calculated threshold, rounded to one decimal place.
- `outlier_tracks` — array of tracks exceeding the threshold.

The comparison uses the unrounded threshold. Rounding is applied only when formatting the final output.

This approach identifies tracks whose tempo is statistically unusual compared with other tracks in the same genre.

### Task 4. Work-background Tracks

**Objective:** Find tracks suitable for background listening while working.

Conditions:
- `loudness` < -10
- `speechiness` < 0.1
- `instrumentalness` > 0.5
- `explicit` = false

The query:

```javascript
const workQuery = {
  "audio_features.loudness": { $lt: -10 },
  "audio_features.speechiness": { $lt: 0.1 },
  "audio_features.instrumentalness": { $gt: 0.5 },
  explicit: false
};

db.tracks.countDocuments(workQuery);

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
).limit(20);
```

The script counts all matching documents and displays the first 20 results with the relevant fields.

The query combines range conditions on nested audio features with a Boolean condition.

The result contains tracks that are relatively quiet, have low speech content, are predominantly instrumental, and do not contain explicit content.

## Part 3 — Indexing and Query Optimization

All index-related tasks are implemented in `queries/part3_indexes.js`.

### Task 1. Query Analysis and Indexing

**Objective:** Analyze the performance of a query filtering pop tracks by danceability and sorting them by popularity.

The query:

```javascript
db.tracks.find({
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
}).sort({
  popularity: -1
});
```

The query combines:
- An equality condition on `track_genre`.
- A range condition on `audio_features.danceability`.
- Sorting by `popularity` in descending order.

#### Execution plan without an index

The query was analyzed using:

```javascript
db.tracks.find({
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
}).sort({
  popularity: -1
}).hint({ $natural: 1 }).explain("executionStats");
```

The `$natural` hint forces a collection scan, allowing the baseline execution plan to be measured even if indexes already exist.

**Results without the index:**

| Metric | Value |
|---|---:|
| Winning plan | COLLSCAN + SORT |
| Documents returned | 354 |
| Documents examined | 113,999 |
| Keys examined | 0 |
| Execution time | 128 ms |

MongoDB scans the entire collection of 113,999 documents to find 354 matching records. The results are then sorted by popularity.

#### Compound index creation

The following compound index was created:

```javascript
db.tracks.createIndex({
  track_genre: 1,
  "audio_features.danceability": 1,
  popularity: -1
});
```

The index includes:
- `track_genre` in ascending order.
- `audio_features.danceability` in ascending order.
- `popularity` in descending order.

#### Execution plan with the index

The same query was executed again using:

```javascript
db.tracks.find({
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
}).sort({
  popularity: -1
}).explain("executionStats");
```

**Results with the index:**

| Metric | Value |
|---|---:|
| Winning plan | IXSCAN + SORT + FETCH |
| Documents returned | 354 |
| Documents examined | 354 |
| Keys examined | 354 |
| Execution time | 1 ms |

#### Performance comparison

| Metric | Without index | With index |
|---|---:|---:|
| Execution plan | COLLSCAN + SORT | IXSCAN + SORT + FETCH |
| Documents returned | 354 | 354 |
| Documents examined | 113,999 | 354 |
| Keys examined | 0 | 354 |
| Execution time | 128 ms | 1 ms |

#### Analysis

The execution plan changed from a collection scan (`COLLSCAN`) to an index scan (`IXSCAN`).

The following fields from `explain("executionStats")` confirm index usage:

- `winningPlan` contains `IXSCAN`.
- `indexName` identifies the compound index `track_genre_1_audio_features.danceability_1_popularity_-1`.
- `totalKeysExamined` is 354.
- `totalDocsExamined` is 354.

The number of examined documents decreased from 113,999 to 354.

The `SORT` stage remains in the indexed execution plan. This is because the query uses a range condition on `audio_features.danceability`, which prevents the index from fully satisfying the requested sort on `popularity`.

**Conclusion:** The compound index significantly reduces the number of documents examined and improves query performance. In the recorded execution, the execution time decreased from 128 ms to 1 ms.

Execution times can vary between runs depending on caching and system conditions, so the number of examined documents and the execution plan are also important indicators of index effectiveness.

### Task 2. Compound Index for Work-background Tracks

**Objective:** Create a compound index for queries that filter tracks using instrumentalness, speechiness, and explicit content.

The following index was created:

```javascript
db.tracks.createIndex({
  "audio_features.instrumentalness": 1,
  "audio_features.speechiness": 1,
  explicit: 1
});
```

The query used to verify index utilization:

```javascript
db.tracks.find({
  "audio_features.instrumentalness": { $gt: 0.5 },
  "audio_features.speechiness": { $lt: 0.1 },
  explicit: false
}).explain("executionStats");
```

#### Execution results

| Metric | Result |
|---|---:|
| Winning plan | IXSCAN + FETCH |
| Documents returned | 16,141 |
| Documents examined | 16,141 |
| Keys examined | 16,844 |
| Execution time | 35 ms |

#### Analysis

The execution plan contains the `IXSCAN` stage, which confirms that MongoDB uses the created compound index.

The `indexName` field identifies the index:

`audio_features.instrumentalness_1_audio_features.speechiness_1_explicit_1`

The `IXSCAN` stage scans the relevant index entries, while the `FETCH` stage retrieves the corresponding documents from the collection.

The query examines 16,844 index keys and retrieves 16,141 documents.

**Conclusion:** The compound index is successfully used for filtering work-background tracks, as confirmed by the `IXSCAN` stage in the execution plan.

### Task 3. Covered Query (Optional)

**Objective:** Determine whether the following query is a covered query, assuming that the compound index from Task 1 already exists.

```javascript
db.tracks.find({
  track_genre: "pop",
  popularity: { $gte: 70 }
});
```

The compound index created in Task 1 is:

```javascript
{
  track_genre: 1,
  "audio_features.danceability": 1,
  popularity: -1
}
```

A covered query is a query that can be answered entirely using an index, without retrieving the full documents from the collection.

For a query to be covered:
- All fields used in the query conditions must be available in the index.
- All fields returned by the query must be available in the index.
- The query must not require fetching documents from the collection.

**Is the given query covered?**

No, the given query is not a covered query.

Although both `track_genre` and `popularity` are included in the compound index, the query does not specify a projection. MongoDB therefore returns complete documents by default.

The compound index does not contain all fields of the original documents, so MongoDB must retrieve the matching documents from the collection.

This requires a `FETCH` stage rather than relying exclusively on index data.

There is also an index-order consideration: `audio_features.danceability` is positioned between `track_genre` and `popularity` in the compound index. Since the query does not constrain `audio_features.danceability`, the index is not ideally structured for an efficient range scan on `popularity`.

**How could the query become covered?**

A projection can restrict the returned fields to those available in the index and exclude `_id`:

```javascript
db.tracks.find(
  {
    track_genre: "pop",
    popularity: { $gte: 70 }
  },
  {
    _id: 0,
    track_genre: 1,
    popularity: 1
  }
);
```

The returned fields are now included in the existing compound index.

However, the index field order still affects how efficiently MongoDB can use the index for this query. A separate index on `track_genre` and `popularity` would be better aligned with these filter conditions.

The execution plan can be checked using:

```javascript
db.tracks.find(
  {
    track_genre: "pop",
    popularity: { $gte: 70 }
  },
  {
    _id: 0,
    track_genre: 1,
    popularity: 1
  }
).explain("executionStats");
```

A covered execution plan should not require a `FETCH` stage and should be able to return the requested fields directly from the index.

## Conclusion

The project demonstrates the main concepts of MongoDB document modeling, data transformation, querying, aggregation, and indexing.

The completed work includes:

- Loading 113,999 raw Spotify track documents into MongoDB.
- Transforming the flat dataset into a document-oriented schema.
- Creating nested objects and arrays.
- Implementing four data query tasks using MongoDB query operators and aggregation pipelines.
- Using `$unwind`, `$lookup`, `$avg`, and `$stdDevPop` for analytical queries.
- Creating two compound indexes.
- Analyzing query execution plans using `explain("executionStats")`.
- Comparing query performance before and after indexing.
- Explaining the concept of covered queries and the importance of index field order.

The results demonstrate how an appropriate document structure, aggregation pipeline, and compound indexes can improve data organization and query performance in MongoDB.
