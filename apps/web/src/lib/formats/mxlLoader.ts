"use client";

/**
 * Decompresses a .mxl file (compressed MusicXML, ZIP-based) and returns the
 * inner MusicXML string.
 *
 * The MXL format spec (MusicXML 3.1 §5) requires:
 *   META-INF/container.xml → lists the rootfile path
 *   <rootfile-path>        → the actual MusicXML document
 */
export async function loadMxlFile(buffer: ArrayBuffer): Promise<string> {
  // Lazy-load JSZip to keep the initial bundle small.
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);

  // 1. Read META-INF/container.xml to find the rootfile path.
  const containerFile = zip.file("META-INF/container.xml");
  if (!containerFile) {
    throw new Error(
      "Invalid .mxl file: META-INF/container.xml is missing. " +
        "Re-export the file from your notation software."
    );
  }

  const containerXml = await containerFile.async("text");
  const rootfileMatch = containerXml.match(/full-path="([^"]+)"/);
  if (!rootfileMatch) {
    throw new Error(
      "Invalid .mxl file: cannot find <rootfile full-path> in container.xml."
    );
  }

  // 2. Extract the MusicXML document.
  const rootfilePath = rootfileMatch[1];
  const musicXmlFile = zip.file(rootfilePath);
  if (!musicXmlFile) {
    throw new Error(
      `Invalid .mxl file: rootfile "${rootfilePath}" not found inside the archive.`
    );
  }

  return musicXmlFile.async("text");
}
