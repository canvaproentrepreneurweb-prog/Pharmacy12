from pathlib import Path
import sys
from urllib.parse import parse_qs, urlencode, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import Server

class handler(Server):
    def process_biopep_request(self, post):
        url = urlsplit(self.path)
        if url.path == '/api/gateway':
            query = parse_qs(url.query)
            action = query.pop('_action', [''])[0]
            image = query.pop('_image', [''])[0]
            if action in {'catalog','config','me','login','register','logout','threads',
                          'thread-status','chat-image','messages','seen','product','push-config','push-subscribe','push-unsubscribe','push-test'}:
                self.path = '/api/' + action + '?' + urlencode(query, doseq=True)
            elif len(image) == 64 and all(c in '0123456789abcdef' for c in image):
                self.path = '/catalog-image/' + image
            else:
                self.send_json({'error':'notFound'},404)
                return
        super().process_biopep_request(post)
