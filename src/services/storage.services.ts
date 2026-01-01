import B2 from "backblaze-b2";

// Get B2 credentials from environment
function getB2Credentials() {
  const applicationKeyId = process.env.B2_APPLICATION_KEY_ID;
  const applicationKey = process.env.B2_APPLICATION_KEY;
  const bucketId = process.env.B2_BUCKET_ID;
  const bucketName = process.env.B2_BUCKET_NAME;

  if (!applicationKeyId || !applicationKey) {
    throw new Error(
      "B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY must be set in environment variables"
    );
  }

  if (!bucketId && !bucketName) {
    throw new Error(
      "Either B2_BUCKET_ID or B2_BUCKET_NAME must be set in environment variables"
    );
  }

  return { applicationKeyId, applicationKey, bucketId, bucketName };
}

// Initialize B2 client (lazy initialization)
function getB2Client(): B2 {
  const { applicationKeyId, applicationKey } = getB2Credentials();
  return new B2({
    applicationKeyId,
    applicationKey,
  });
}

export async function saveAudioToBucket(
  audio: Buffer,
  audioId: string
): Promise<void> {
  try {
    const { bucketId } = getB2Credentials();
    const b2 = getB2Client();

    // Authorize with B2
    await b2.authorize();

    // Get upload URL
    const uploadUrlResponse = await b2.getUploadUrl({
      bucketId: bucketId!,
    });

    const { uploadUrl, authorizationToken } = uploadUrlResponse.data;

    // Save as MP3 format
    const fileName = `${audioId}.mp3`;

    // Upload the file
    await b2.uploadFile({
      uploadUrl,
      uploadAuthToken: authorizationToken,
      fileName,
      data: audio,
      contentLength: audio.length,
      mime: "audio/mpeg", // MP3 files use audio/mpeg MIME type
    });

    console.log(`Audio file ${fileName} saved to B2 bucket successfully`);
  } catch (error) {
    console.error("Error saving audio to B2 bucket:", error);
    throw new Error(
      `Failed to save audio to bucket: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

export async function getAudioFromBucket(audioId: string): Promise<Buffer> {
  try {
    const { bucketName } = getB2Credentials();
    const b2 = getB2Client();

    if (!bucketName) {
      throw new Error(
        "B2_BUCKET_NAME must be set to retrieve files from bucket"
      );
    }

    // Authorize with B2
    await b2.authorize();
    
    let fileData: Buffer | null = null;
    let lastError: Error | null = null;

    try {
      const fileName = `${audioId}.mp3`;

      // Download file
      const downloadResponse = await b2.downloadFileByName({
        bucketName: bucketName!,
        fileName,
        responseType: "arraybuffer",
      });

      // Convert ArrayBuffer to Buffer
      if (downloadResponse.data instanceof ArrayBuffer) {
        fileData = Buffer.from(downloadResponse.data);
      } else if (Buffer.isBuffer(downloadResponse.data)) {
        fileData = downloadResponse.data;
      } else {
        fileData = Buffer.from(downloadResponse.data as any);
      }

      console.log(
        `Audio file ${fileName} retrieved from B2 bucket successfully`
      );
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Unknown error");
      // Continue to next extension
    }

    if (!fileData) {
      throw new Error(
        `Audio file with ID ${audioId} not found in bucket. ${
          lastError ? lastError.message : ""
        }`
      );
    }

    return fileData;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    // Only log as error if it's not a "not found" error (which is handled gracefully upstream)
    const isNotFoundError = errorMessage.includes("not found");
    if (!isNotFoundError) {
      console.error("Error retrieving audio from B2 bucket:", error);
    }
    throw new Error(
      `Failed to retrieve audio from bucket: ${errorMessage}`
    );
  }
}
