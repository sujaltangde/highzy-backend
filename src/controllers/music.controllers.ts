import { Request, Response } from "express";
import { spawn, ChildProcess } from "child_process";
import youtubesearchapi from "youtube-search-api";
import { getAudioBlob } from "../services/audio.services";
import {
  getAudioFromBucket,
  saveAudioToBucket,
} from "../services/storage.services";
import { AppDataSource } from "../data-source";
import { Audio } from "../models/Audio";

export class MusicController {
  public search = async (req: Request, res: Response): Promise<void> => {
    const query = req.query.q as string;

    if (!query) {
      res.status(400).json({ error: 'Query parameter "q" is required' });
      return;
    }

    try {
      // Fetch the top 10 YouTube videos for the given query
      const searchResults = await youtubesearchapi.GetListByKeyword(
        query,
        false,
        10,
        [{ type: "video" }]
      );


      // Map the results to include only the required fields
      const videos = searchResults.items.map((item: any) => ({
        audioId: item.id,
        thumbnail: item.thumbnail.thumbnails[0].url,
        channelName: item.channelTitle,
        title: item.title,
      }));

      res.json(videos);
    } catch (error) {
      console.error("Error fetching YouTube videos:", error);
      res.status(500).json({
        error: "Failed to fetch YouTube videos",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  public getAudio = async (req: Request, res: Response): Promise<void> => {
    const audioId = req.query.audioId as string;

    if (!audioId) {
      res.status(400).json({ error: 'Query parameter "audioId" is required' });
      return;
    }

    try {
      // Check if audioId exists in the database
      const audioRepository = AppDataSource.getRepository(Audio);
      const existingAudio = await audioRepository.findOne({
        where: { audioId },
        select: ['audioId'],
      });

      let audioFile: Buffer;

      if (!existingAudio) {
        // Download audio and return immediately, save to bucket/DB later
        const audioData = await getAudioBlob(audioId);
        audioFile = audioData.audio;

        // Save to bucket first, then save to DB only after bucket save succeeds
        saveAudioToBucket(audioFile, audioId)
          .then(() => {
            // Only save to DB after bucket save succeeds
            return audioRepository.save({ audioId });
          })
          .catch((err) => {
            console.error(`Failed to save audio ${audioId}:`, err);
          });
      } else {
        try {
          audioFile = await getAudioFromBucket(audioId);
        } catch (error) {
          // If bucket file doesn't exist yet (race condition), try once more in case another request just saved it
          try {
            audioFile = await getAudioFromBucket(audioId);
          } catch (retryError) {
            // Still not in bucket, download it
            console.log(`Audio not in bucket yet, downloading for ${audioId}`);
            const audioData = await getAudioBlob(audioId);
            audioFile = audioData.audio;
            
            // Save to bucket asynchronously
            saveAudioToBucket(audioFile, audioId).catch((err) => {
              console.error(`Failed to save audio ${audioId} to bucket:`, err);
            });
          }
        }
      }

      res.setHeader("Content-Type", "audio/mp4");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${audioId}.m4a"`
      );
      res.setHeader("Content-Length", audioFile.length.toString());
      res.send(audioFile);
    } catch (error) {
      console.error("Error playing audio:", error);
      res.status(500).json({
        error: "Failed to play audio",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };
}
