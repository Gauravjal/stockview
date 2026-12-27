package com.stockview.entity;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "shareholdings")
public class ShareholdingDocument {

    @Id
    private String symbol;
    private Instant fetchedAt;
    private List<Map<String, Object>> records;

    public ShareholdingDocument() {}

    public ShareholdingDocument(String symbol, Instant fetchedAt, List<Map<String, Object>> records) {
        this.symbol = symbol;
        this.fetchedAt = fetchedAt;
        this.records = records;
    }

    public String getSymbol() { return symbol; }
    public void setSymbol(String symbol) { this.symbol = symbol; }
    public Instant getFetchedAt() { return fetchedAt; }
    public void setFetchedAt(Instant fetchedAt) { this.fetchedAt = fetchedAt; }
    public List<Map<String, Object>> getRecords() { return records; }
    public void setRecords(List<Map<String, Object>> records) { this.records = records; }
}
