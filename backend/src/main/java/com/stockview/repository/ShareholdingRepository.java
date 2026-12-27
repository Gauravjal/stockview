package com.stockview.repository;

import com.stockview.entity.ShareholdingDocument;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ShareholdingRepository extends MongoRepository<ShareholdingDocument, String> {
}
