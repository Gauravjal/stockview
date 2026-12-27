package com.stockview.service;

import com.stockview.client.NseClient;
import com.stockview.entity.ShareholdingDocument;
import com.stockview.repository.ShareholdingRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class ShareholdingService {

    private static final Duration FRESH_TTL = Duration.ofDays(7);

    private final ShareholdingRepository repository;
    private final NseClient nseClient;

    public ShareholdingService(ShareholdingRepository repository, NseClient nseClient) {
        this.repository = repository;
        this.nseClient = nseClient;
    }

    public ShareholdingDocument getShareholding(String rawSymbol, boolean forceRefresh) {
        String symbol = rawSymbol.trim().toUpperCase();
        Optional<ShareholdingDocument> cached = repository.findById(symbol);

        if (!forceRefresh && cached.isPresent() && isFresh(cached.get())) {
            return cached.get();
        }

        try {
            List<Map<String, Object>> records = nseClient.fetchShareholding(symbol);
            ShareholdingDocument doc = new ShareholdingDocument(symbol, Instant.now(), records);
            return repository.save(doc);
        } catch (RuntimeException ex) {
            if (cached.isPresent()) {
                return cached.get();
            }
            throw ex;
        }
    }

    private boolean isFresh(ShareholdingDocument doc) {
        return doc.getFetchedAt() != null
                && Duration.between(doc.getFetchedAt(), Instant.now()).compareTo(FRESH_TTL) < 0;
    }
}
