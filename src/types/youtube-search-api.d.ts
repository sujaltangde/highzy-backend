declare module 'youtube-search-api' {
  interface Thumbnail {
    url: string;
    width: number;
    height: number;
  }

  interface Thumbnails {
    thumbnails: Thumbnail[];
  }

  interface VideoItem {
    id: string;
    title: string;
    channelTitle: string;
    thumbnail: Thumbnails;
  }

  interface SearchResults {
    items: VideoItem[];
  }

  function GetListByKeyword(
    keyword: string,
    limit: boolean,
    limitNumber: number,
    options: Array<{ type: string }>
  ): Promise<SearchResults>;

  export { GetListByKeyword };
  export default {
    GetListByKeyword,
  };
}

